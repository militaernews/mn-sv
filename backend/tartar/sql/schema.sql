-- Applied on every start: only additive, idempotent statements. Never drop here.

CREATE TABLE if NOT exists accounts
(
    id          INT GENERATED ALWAYS AS IDENTITY,
    api_key     varchar(64) NOT NULL,
    valid_until timestamptz NOT NULL,
    primary key (id)
);

CREATE TABLE if NOT exists reports
(
    id          INT GENERATED ALWAYS AS IDENTITY,
    user_id     bigint      NOT NULL,
    account_id  integer     NOT NULL,
    message     text        not null,
    reported_at timestamptz NOT NULL default current_date,
    --maybe also banned_at ?
    is_banned   boolean,
    primary key (id),
    CONSTRAINT reported_by
        FOREIGN KEY (account_id) REFERENCES accounts (id)
);

-- The report endpoint files every report under account 1.
insert into accounts (id, api_key, valid_until) overriding system value
values (1, 'default', 'infinity') on conflict (id) do nothing;
