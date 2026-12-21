create table if not exists mn_usage (
  uid bigint primary key, used bigint[] not null default '{}', exported bigint[] not null default '{}');
create table if not exists mn_referrals (
  referrer bigint not null, invited bigint not null, converted boolean not null default false,
  primary key (referrer, invited));
create table if not exists mn_events (
  id bigserial primary key, at bigint not null, uid bigint not null default 0,
  role text not null default 'free', kind text not null, target text not null default '',
  detail jsonb not null default '{}'::jsonb);
create index if not exists mn_events_at_idx on mn_events (at desc);
create index if not exists mn_events_kind_idx on mn_events (kind, at desc);
create index if not exists mn_events_uid_idx on mn_events (uid, at desc);
create table if not exists mn_editor_invites (
  code text primary key, telegram_id bigint not null, created_by bigint not null,
  created_at bigint not null, expires_at bigint not null,
  used_at bigint, revoked_at bigint);
alter table mn_editor_invites add column if not exists username text;
create table if not exists mn_favorites (
  user_id text not null, channel_id bigint not null, primary key (user_id, channel_id));
create table if not exists mn_channel_stats (
  username text not null, recorded_at bigint not null,
  subscribers integer, err real, err24 real, primary key (username, recorded_at));
-- The stats overview reads the last 30 days of every channel; the primary key
-- starts with the username and cannot serve that range.
create index if not exists mn_channel_stats_recorded_idx on mn_channel_stats (recorded_at);
create table if not exists mn_push_subscriptions (
  user_id text not null, endpoint text not null, p256dh text not null, auth text not null,
  plan text not null default 'free', created_at bigint not null, primary key (user_id, endpoint));
-- Unsubscribing deletes by endpoint alone, which the primary key cannot serve.
create index if not exists mn_push_subscriptions_endpoint_idx on mn_push_subscriptions (endpoint);
create table if not exists mn_gift_codes (
  code text primary key, kind text not null, days integer not null default 1,
  created_at bigint not null, redeemed_by text, redeemed_at bigint);
-- The account page lists the gifts a user redeemed.
create index if not exists mn_gift_codes_redeemed_idx on mn_gift_codes (redeemed_by);
create table if not exists mn_rewards (
  uid bigint not null, kind text not null, granted_at bigint not null, primary key (uid, kind));
create table if not exists mn_roles (
  subject text primary key, role text not null check (role in ('admin', 'editor')),
  granted_at bigint not null);
create table if not exists mn_passes (
  uid bigint primary key, plan text not null check (plan in ('pro', 'max')),
  exp bigint not null, source text not null default 'stars', updated_at bigint not null);
create table if not exists mn_fwd_links (
  id bigserial primary key,
  author text not null,
  target text not null,
  title text not null,
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint);
create table if not exists mn_fwd_clicks (
  id bigserial primary key,
  link_id bigint not null references mn_fwd_links(id) on delete cascade,
  address text not null default '',
  accessed_at bigint not null default (extract(epoch from now()) * 1000)::bigint);
create index if not exists mn_fwd_clicks_link_at_idx on mn_fwd_clicks (link_id, accessed_at desc);
create table if not exists mn_settings (
  key text primary key, value jsonb not null, updated_at bigint not null);
-- AI provider keys (BYOK): the ciphertext is encrypted by the site server, so
-- only a masked hint and the chosen model are ever readable back.
create table if not exists mn_ai_keys (
  subject text not null,
  provider text not null check (provider in ('openrouter', 'anthropic', 'google', 'openai')),
  key_ciphertext text not null,
  hint text not null,
  model text not null default '',
  created_at bigint not null,
  updated_at bigint not null,
  last_used_at bigint,
  primary key (subject, provider));

-- Gift codes can be claimed many times (max_uses, 0 = unlimited) inside an
-- optional validity window (valid_from/valid_until, 0 = open, epoch seconds).
alter table mn_gift_codes add column if not exists max_uses integer not null default 1;
alter table mn_gift_codes add column if not exists valid_from bigint not null default 0;
alter table mn_gift_codes add column if not exists valid_until bigint not null default 0;
create table if not exists mn_gift_claims (
  id bigserial primary key,
  code text not null references mn_gift_codes(code) on delete cascade,
  uid text not null,
  claimed_at bigint not null);
create index if not exists mn_gift_claims_code_idx on mn_gift_claims (code, claimed_at desc);
create index if not exists mn_gift_claims_uid_idx on mn_gift_claims (uid, claimed_at desc);
-- The single redemptions of the first version become claims exactly once.
insert into mn_gift_claims (code, uid, claimed_at)
select code, redeemed_by, redeemed_at from mn_gift_codes
where redeemed_by is not null and redeemed_at is not null
  and not exists (
    select 1 from mn_gift_claims c
    where c.code = mn_gift_codes.code and c.uid = mn_gift_codes.redeemed_by)
on conflict do nothing;

-- The display identity the admin overview shows, per uid: Telegram's first
-- name (mandatory there) and its optional username.
create table if not exists mn_user_profiles (
  uid bigint primary key,
  first_name text not null default '',
  username text,
  updated_at bigint not null);
