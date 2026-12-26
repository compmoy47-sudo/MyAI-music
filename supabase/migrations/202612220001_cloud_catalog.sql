-- MyAI Cloud Catalog v1
-- Run once in Supabase SQL Editor. Audio is never copied into this database.
create extension if not exists pgcrypto;

create table if not exists public.catalog_tracks (
  id uuid primary key default gen_random_uuid(),
  fingerprint text not null unique,
  title text not null,
  artist text not null,
  album_name text,
  preview_url text,
  duration integer not null default 0 check (duration >= 0),
  artwork_url text,
  genre text,
  source text not null check (source in ('Audius','AppleMusic')),
  provider_track_id text not null,
  provider_url text,
  explicit boolean not null default false,
  instrumental boolean not null default false,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  discovery_count integer not null default 1
);

create index if not exists catalog_tracks_search_idx
  on public.catalog_tracks using gin (to_tsvector('simple', title || ' ' || artist));
create index if not exists catalog_tracks_artist_idx on public.catalog_tracks (lower(artist));

alter table public.catalog_tracks enable row level security;
drop policy if exists "Anyone can read shared catalog" on public.catalog_tracks;
create policy "Anyone can read shared catalog" on public.catalog_tracks
  for select to anon, authenticated using (true);

create or replace function public.publish_catalog_discoveries(items jsonb)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  item jsonb;
  changed integer := 0;
  fp text;
  clean_title text;
  clean_artist text;
begin
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 100 then
    raise exception 'Expected an array of at most 100 tracks';
  end if;
  for item in select value from jsonb_array_elements(items) loop
    clean_title := left(trim(coalesce(item->>'title','')), 300);
    clean_artist := left(trim(coalesce(item->>'artist','')), 300);
    if clean_title = '' or clean_artist = '' then continue; end if;
    if item->>'source' not in ('Audius','AppleMusic') then continue; end if;
    if coalesce(item->>'provider_track_id','') = '' then continue; end if;
    fp := lower(trim(coalesce(item->>'isrc','')));
    if fp = '' then
      fp := encode(digest(lower(regexp_replace(clean_title,'[^[:alnum:]]','','g')) || '|' ||
        lower(regexp_replace(clean_artist,'[^[:alnum:]]','','g')) || '|' ||
        (coalesce((item->>'duration')::integer,0)/5)::text || '|' ||
        coalesce(item->>'source','') || '|' || (item->>'provider_track_id'), 'sha256'),'hex');
    end if;
    insert into public.catalog_tracks
      (fingerprint,title,artist,album_name,preview_url,duration,artwork_url,genre,source,provider_track_id,provider_url,explicit,instrumental)
    values
      (fp,clean_title,clean_artist,nullif(left(item->>'album_name',300),''),nullif(left(item->>'preview_url',2000),''),greatest(0,coalesce((item->>'duration')::integer,0)),
       nullif(left(item->>'artwork_url',2000),''),nullif(left(item->>'genre',120),''),
       item->>'source',left(item->>'provider_track_id',300),nullif(left(item->>'provider_url',2000),''),
       coalesce((item->>'explicit')::boolean,false),coalesce((item->>'instrumental')::boolean,false))
    on conflict (fingerprint) do update set
      last_seen_at = now(),
      discovery_count = public.catalog_tracks.discovery_count + 1,
      artwork_url = coalesce(excluded.artwork_url, public.catalog_tracks.artwork_url),
      provider_url = coalesce(excluded.provider_url, public.catalog_tracks.provider_url),
      album_name = coalesce(excluded.album_name, public.catalog_tracks.album_name),
      preview_url = coalesce(excluded.preview_url, public.catalog_tracks.preview_url);
    changed := changed + 1;
  end loop;
  return changed;
end;
$$;

revoke all on function public.publish_catalog_discoveries(jsonb) from public;
grant execute on function public.publish_catalog_discoveries(jsonb) to anon, authenticated;
grant select on public.catalog_tracks to anon, authenticated;
