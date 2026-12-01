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

create table if not exists pending_edits (
  id serial primary key,
  channel_id bigint references sources(channel_id) on delete cascade,
  user_id text not null references users(id) on delete cascade,
  channel_name text,
  username text,
  bias text,
  invite text,
  avatar text references files(id) on delete set null,
  bloats text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by text references users(id)
);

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

create materialized view if not exists citation_edges as
with mentions as (
  select p.source_channel_id as citing_id, lower((m.match)[1]) as cited_username
  from posts p
  cross join lateral regexp_matches(p.message_text, 't[.]me/([A-Za-z0-9_]{2,})', 'g') as m(match)
  where p.message_text is not null
)
select mentions.citing_id, sources.channel_id as cited_id, count(*)::integer as weight
from mentions
join sources on lower(sources.username) = mentions.cited_username
where sources.channel_id <> mentions.citing_id
group by mentions.citing_id, sources.channel_id;

create unique index if not exists citation_edges_pair on citation_edges (citing_id, cited_id);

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
