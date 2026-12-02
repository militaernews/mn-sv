--drop table posts;
--ALTER TABLE posts ADD COLUMN  media_id bigint;
CREATE TABLE destinations
  (
     channel_id BIGINT NOT NULL,
     name       VARCHAR(128) NOT NULL,
     group_id   BIGINT,
     PRIMARY KEY (channel_id)
  );

CREATE TABLE sources
  (
     channel_id   BIGINT NOT NULL,
     channel_name VARCHAR(128) NOT NULL,
     bias         TEXT,
     display_name VARCHAR(128),
     invite       VARCHAR(20),
     username     VARCHAR(32),
     api_id       INT,
     description  TEXT,
     rating       INT,
     destination  BIGINT,
     detail_id    INT,
     is_spread boolean  default true,
     is_active boolean  default false,
     PRIMARY KEY (channel_id),
     CONSTRAINT fk_destination FOREIGN KEY(destination) REFERENCES destinations(
     channel_id),
     CONSTRAINT fk_account FOREIGN KEY(api_id) REFERENCES accounts(api_id)
  );

CREATE TABLE bloats
  (
     channel_id BIGINT NOT NULL,
     pattern    TEXT NOT NULL,
     PRIMARY KEY (channel_id, pattern),
     CONSTRAINT fk_channel FOREIGN KEY(channel_id) REFERENCES sources(channel_id
     )
  );

CREATE TABLE posts
  (
     destination       BIGINT,
     message_id        INT NOT NULL,
     source_channel_id BIGINT NOT NULL,
     source_message_id INT NOT NULL,
     backup_id         INT NOT NULL,
     reply_id          INT,
     message_text      TEXT,
     file_id           BIGINT,
     PRIMARY KEY (source_channel_id, source_message_id),
     CONSTRAINT fk_channel FOREIGN KEY(source_channel_id) REFERENCES sources(
     channel_id),
     CONSTRAINT fk_destination FOREIGN KEY(destination) REFERENCES destinations(
     channel_id)
      CONSTRAINT unique_source_message
   UNIQUE (source_channel_id, source_message_id)
  );

CREATE TABLE accounts
  (
     api_id       BIGINT NOT NULL,
     api_hash     TEXT NOT NULL,
     user_id BIGINT NOT NULL,
     name         VARCHAR(20) NOT NULL,
     phone_number VARCHAR(14) NOT NULL,
     description  TEXT,
     PRIMARY KEY (api_id)
  );

-- Filled by the collector's daily source crawl (bot/collector/crawl.py).
CREATE TABLE IF NOT EXISTS mn_source_profiles (
    channel_id BIGINT PRIMARY KEY,
    title TEXT,
    username TEXT,
    description TEXT,
    subscribers INT,
    posts_per_day REAL,
    forward_share REAL,
    last_post_at BIGINT,
    crawled_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS mn_source_links (
    from_channel_id BIGINT NOT NULL,
    to_channel_id BIGINT NOT NULL,
    to_username TEXT,
    to_title TEXT,
    forwards INT NOT NULL DEFAULT 0,
    mentions INT NOT NULL DEFAULT 0,
    last_seen BIGINT,
    PRIMARY KEY (from_channel_id, to_channel_id)
);
CREATE INDEX IF NOT EXISTS mn_source_links_to ON mn_source_links (to_channel_id);
CREATE TABLE IF NOT EXISTS mn_source_posts_daily (
    channel_id BIGINT NOT NULL,
    day DATE NOT NULL,
    posts INT NOT NULL,
    forwards INT NOT NULL,
    PRIMARY KEY (channel_id, day)
);

-- Collector account status and post counts (bot/collector/status.py)
CREATE TABLE IF NOT EXISTS mn_collector_status (
    api_id BIGINT PRIMARY KEY,
    name TEXT,
    user_id BIGINT,
    username TEXT,
    premium BOOLEAN,
    channels INT,
    supergroups INT,
    groups INT,
    slot_limit INT,
    sources_assigned INT,
    sources_active INT,
    sources_missing INT,
    missing_sample TEXT,
    last_error TEXT,
    updated_at BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS mn_collector_daily (
    api_id BIGINT NOT NULL,
    day DATE NOT NULL,
    posts INT NOT NULL DEFAULT 0,
    PRIMARY KEY (api_id, day)
);
CREATE TABLE IF NOT EXISTS mn_collector_runs (
    kind TEXT NOT NULL,
    started_at BIGINT NOT NULL,
    finished_at BIGINT,
    done INT,
    failed INT,
    added INT,
    PRIMARY KEY (kind, started_at)
);

-- Post engagement for ERR, ERR24 and ER (bot/collector/engagement.py)
CREATE TABLE IF NOT EXISTS mn_post_engagement (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    posted_at BIGINT NOT NULL,
    views INT,
    reactions INT,
    forwards INT,
    updated_at BIGINT,
    views_24h INT,
    reactions_24h INT,
    forwards_24h INT,
    age_24h INT,
    PRIMARY KEY (channel_id, message_id)
);
CREATE INDEX IF NOT EXISTS mn_post_engagement_time ON mn_post_engagement (channel_id, posted_at);
CREATE TABLE IF NOT EXISTS mn_source_subscribers_daily (
    channel_id BIGINT NOT NULL,
    day DATE NOT NULL,
    subscribers INT NOT NULL,
    PRIMARY KEY (channel_id, day)
);
ALTER TABLE mn_post_engagement ADD COLUMN IF NOT EXISTS is_forward BOOLEAN;
CREATE TABLE IF NOT EXISTS mn_post_text (
    channel_id BIGINT NOT NULL,
    message_id BIGINT NOT NULL,
    posted_at BIGINT NOT NULL,
    text TEXT NOT NULL,
    language TEXT,
    topics TEXT[],
    PRIMARY KEY (channel_id, message_id)
);
CREATE INDEX IF NOT EXISTS mn_post_text_time ON mn_post_text (channel_id, posted_at);

-- History backfill progress per source (bot/collector/backfill.py)
CREATE TABLE IF NOT EXISTS mn_source_backfill (
    channel_id BIGINT PRIMARY KEY,
    oldest_id BIGINT,
    oldest_at BIGINT,
    posts INT NOT NULL DEFAULT 0,
    done BOOLEAN NOT NULL DEFAULT FALSE,
    error TEXT,
    updated_at BIGINT NOT NULL
);
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS verified BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS scam BOOLEAN;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS fake BOOLEAN;

-- Statistics-only sources (joined and measured, not forwarded to a feed)
ALTER TABLE sources ADD COLUMN IF NOT EXISTS collect BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS mn_collect_requests (
    username TEXT PRIMARY KEY,
    api_id BIGINT NOT NULL,
    channel_id BIGINT,
    error TEXT,
    updated_at BIGINT
);
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS created_at BIGINT;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS invite_link TEXT;
ALTER TABLE mn_source_profiles ADD COLUMN IF NOT EXISTS invite_fetched_at BIGINT;
