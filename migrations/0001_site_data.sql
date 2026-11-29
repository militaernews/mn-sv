-- Usage counters and referrals for the mn-sv site. The app also creates these at startup.
create table if not exists mn_usage (
    uid bigint primary key,
    used bigint[] not null default '{}',
    exported bigint[] not null default '{}'
);

create table if not exists mn_referrals (
    referrer bigint not null,
    invited bigint not null,
    converted boolean not null default false,
    primary key (referrer, invited)
);
