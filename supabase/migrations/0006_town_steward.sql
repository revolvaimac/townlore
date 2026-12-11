-- townlore 0006: town steward and guide profile (per community)
alter table public.communities add column if not exists curator_title text default 'Town steward and guide';
alter table public.communities add column if not exists curator_url text;
alter table public.communities add column if not exists curator_photo_credit text;
alter table public.communities add column if not exists curator_photos jsonb not null default '[]'::jsonb;
alter table public.communities add column if not exists curator_bio_approved boolean not null default false;
update public.communities set curator_title = 'Town steward and guide' where slug = 'fairhaven' and curator_title is null;
