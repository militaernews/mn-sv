-- Idempotent Newsmix schema for the shared database behind mn-data.
-- Applied at backend startup. The live DB predates the standalone mix app's
-- tables, so every statement is safe to re-run.

create table if not exists files (
  id text primary key,
  key text not null unique,
  file_name text not null,
  content_type text not null,
  size_bytes integer not null,
  uploaded_by text not null,
  uploaded_at timestamptz not null default now()
);

alter table sources add column if not exists avatar text;
alter table sources add column if not exists language text;
alter table bloats add column if not exists created_at timestamptz not null default now();

create table if not exists users (
  id text primary key,
  email text unique,
  telegram_id bigint unique,
  username text,
  picture text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
-- Deleting a user cascades into their sessions; without this each delete scans the table.
create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists pending_edits (
  id serial primary key,
  channel_id bigint references sources(channel_id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  channel_name text,
  username text,
  bias text,
  invite text,
  -- Tri-state: null keeps the channel's picture, '' removes it, any other
  -- value is an uploaded file id. The empty string is not a file, so the
  -- column cannot be a foreign key.
  avatar text,
  bloats text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text references users(id)
);

-- Older databases had a foreign key on pending_edits.avatar, which rejects the
-- '' (remove) state. Drop it under either name it may have.
alter table pending_edits drop constraint if exists pending_edits_avatar_fkey;
alter table pending_edits drop constraint if exists pending_edits_avatar_files_id_fk;

create table if not exists pending_creations (
  id serial primary key,
  user_id text not null references users(id) on delete cascade,
  channel_id bigint,
  channel_name text not null,
  username text not null,
  bias text not null,
  invite text,
  avatar text references files(id) on delete set null,
  bloats text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text references users(id)
);

-- Which tracked channel links to which, from the text of collected posts.
-- `message_text` is Newsmix's own output: the post, then "Quelle: <a href=…>" with
-- links to the source and its nn_backup copy, then the feed's footer. Only the part
-- before that attribution is the source's own text, and links to Newsmix's own
-- channels (the backup and the feeds) never count. `citation_edges` (without
-- these rules) is replaced by `citation_edges_v2`.
drop materialized view if exists citation_edges;

create materialized view if not exists citation_edges_v2 as
with own_text as (
  select p.source_channel_id as citing_id,
         regexp_replace(p.message_text, '\n\nQuelle: <a href=.*$', '') as body
  from posts p
  where p.message_text is not null
), mentions as (
  select own_text.citing_id, lower((m.match)[1]) as cited_username
  from own_text
  cross join lateral regexp_matches(own_text.body, 't[.]me/([A-Za-z0-9_]{2,})', 'g') as m(match)
)
select mentions.citing_id, sources.channel_id as cited_id, count(*)::integer as weight
from mentions
join sources on lower(sources.username) = mentions.cited_username
where sources.channel_id <> mentions.citing_id
  and lower(sources.username) <> 'nn_backup'
  and sources.channel_id not in (select channel_id from destinations)
group by mentions.citing_id, sources.channel_id;

create unique index if not exists citation_edges_v2_pair on citation_edges_v2 (citing_id, cited_id);

create materialized view if not exists channel_stats as
select source_channel_id as channel_id, count(*)::integer as posts
from posts
group by source_channel_id;

create unique index if not exists channel_stats_channel on channel_stats (channel_id);

-- When a post was collected. Older rows predate the column and stay NULL, so
-- time-based figures only cover posts collected since it was added.
alter table posts add column if not exists created_at timestamptz;
alter table posts alter column created_at set default now();
create index if not exists posts_created_at on posts (created_at);
-- The stats overview counts forwarded posts per feed on every range.
create index if not exists posts_destination on posts (destination);
-- The processor looks up the source post of every reply in the backup channel
-- by its backup message id, newest first; this also serves plain id lookups, so
-- the single-column index it replaces is dropped.
drop index if exists posts_backup_id;
create index if not exists posts_backup_created on posts (backup_id, created_at desc);

-- Editorial reliability assessment of a source (1 = unreliable … 5 = very
-- reliable), with a short public reason and when it was last set.
alter table sources add column if not exists reliability smallint;
alter table sources add column if not exists reliability_note text;
alter table sources add column if not exists reliability_at timestamptz;

-- Measured signals per source, recomputed by the data API from recent posts.
create table if not exists source_signals (
  channel_id bigint primary key,
  posts integer not null,
  corroborated integer not null,
  sourced integer not null,
  window_days integer not null,
  computed_at timestamptz not null default now()
);

-- Channel creation dates, filled by the collector (the table belongs to it).
alter table if exists mn_source_profiles add column if not exists created_at bigint;
alter table if exists mn_source_profiles add column if not exists invite_link text;
alter table if exists mn_source_profiles add column if not exists invite_fetched_at bigint;

-- Editorial classification of a source: one primary category (the list is in
-- frontend/src/lib/newsmix/analysis.ts and crates/data-api/src/analysis) and
-- whether it is an official account. NULL means the editors left it open, so
-- the automated suggestion in mn_channel_analysis applies.
alter table sources add column if not exists category text;
alter table sources add column if not exists official boolean;

-- Automated profile of a source, written by the data API's analysis job.
-- Kept apart from the editors' fields: the job never writes `rating`,
-- `reliability`, `category` or `official`.
--   category, official, topics, factuality, factuality_note: suggested by a
--     free LLM from a sample of recent posts (`model`, `analysed_at`);
--     factuality is 1 (often false) to 5 (consistently factual), re-rated
--     about monthly.
--   languages: usual languages of the posts, [{"code": "uk", "share": 0.8}],
--     from the per-post language detection in mn_post_text.
--   latin_name, original_name: the Latin display name the job set and the
--     non-Latin name it replaced.
create table if not exists mn_channel_analysis (
  channel_id bigint primary key,
  category text,
  official boolean,
  topics jsonb,
  factuality smallint,
  factuality_note text,
  posts_sampled integer,
  model text,
  analysed_at timestamptz,
  attempted_at timestamptz,
  error text,
  languages jsonb,
  languages_at timestamptz,
  latin_name text,
  original_name text,
  latin_at timestamptz
);

-- English translations of the most frequent post words, so the word cloud can
-- show them without asking the LLM again. One row per word, written once.
create table if not exists mn_word_translations (
  word text primary key,
  english text not null,
  at timestamptz not null default now()
);
