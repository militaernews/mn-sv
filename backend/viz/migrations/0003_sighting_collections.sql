-- A collection groups the posts media was seen in ("memes" for the original channels,
-- "newsmix" for media contributed by the Newsmix collectors). An item belongs to every
-- collection one of its sightings is in; items without any sighting count as "memes".
alter table media_sightings add column if not exists collection text not null default 'memes';

create index if not exists media_sightings_collection_idx on media_sightings (collection, media_item_id);
