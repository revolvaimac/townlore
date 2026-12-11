-- townlore core schema: multi-community atlas with curator-scoped access
create extension if not exists pgcrypto;

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  state text,
  tagline text,
  intro text,
  curator_name text,
  curator_bio text,
  curator_photo_url text,
  presented_by text,
  center_lng double precision not null,
  center_lat double precision not null,
  default_zoom double precision not null default 12.5,
  max_bounds jsonb,               -- [[w,s],[e,n]]
  boundary_query text,            -- OSM/Nominatim lookup used for the official boundary
  boundary_geojson jsonb,         -- cached official municipal boundary
  boundary_source text,
  cover_image_url text,
  cover_image_credit text,
  theme jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  is_test boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.community_members (
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'curator' check (role in ('curator','editor')),
  created_at timestamptz not null default now(),
  primary key (community_id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  icon text not null default 'pin',
  color text not null default '#3E6E8E',
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  unique (community_id, slug)
);

create table public.neighborhoods (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  color text not null default '#B9CBD6',
  geojson jsonb,                  -- Polygon/MultiPolygon geometry, editorial unless is_official
  is_official boolean not null default false,
  boundary_note text default 'Approximate community area drawn by the curator.',
  sort_order int not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id, slug)
);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  slug text not null,
  name text not null,
  category_id uuid references public.categories(id) on delete set null,
  neighborhood_id uuid references public.neighborhoods(id) on delete set null,
  lat double precision,
  lng double precision,
  coord_source text,
  address text,
  show_address boolean not null default true,
  summary text,
  body text,
  featured_image_url text,
  image_credit text,
  author_name text,
  sources jsonb not null default '[]'::jsonb,   -- [{label,url}]
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  published_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id, slug),
  constraint published_needs_pin check (status <> 'published' or (lat is not null and lng is not null))
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  slug text not null,
  title text not null,
  subtitle text,
  summary text,
  body text,
  featured_image_url text,
  image_credit text,
  author_name text,
  historical_dates text,
  sources jsonb not null default '[]'::jsonb,
  seo_title text,
  seo_description text,
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived')),
  published_at timestamptz,
  is_featured boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (community_id, slug)
);

create table public.story_places (
  story_id uuid not null references public.stories(id) on delete cascade,
  place_id uuid not null references public.places(id) on delete cascade,
  primary key (story_id, place_id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  place_id uuid references public.places(id) on delete set null,
  body text not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create index on public.places (community_id, status);
create index on public.stories (community_id, status, published_at desc);
create index on public.categories (community_id);
create index on public.neighborhoods (community_id);

-- helpers ------------------------------------------------------------
create or replace function public.is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.can_edit_community(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_platform_admin()
      or exists (select 1 from public.community_members m where m.community_id = cid and m.user_id = auth.uid())
$$;

create or replace function public.is_live(st text, pub timestamptz) returns boolean
language sql stable as $$
  select st = 'published' or (st = 'scheduled' and pub is not null and pub <= now())
$$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_comm before update on public.communities for each row execute function public.touch_updated_at();
create trigger t_nb before update on public.neighborhoods for each row execute function public.touch_updated_at();
create trigger t_pl before update on public.places for each row execute function public.touch_updated_at();
create trigger t_st before update on public.stories for each row execute function public.touch_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)))
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS ------------------------------------------------------------------
alter table public.communities enable row level security;
alter table public.profiles enable row level security;
alter table public.community_members enable row level security;
alter table public.categories enable row level security;
alter table public.neighborhoods enable row level security;
alter table public.places enable row level security;
alter table public.stories enable row level security;
alter table public.story_places enable row level security;
alter table public.notes enable row level security;

create policy comm_read on public.communities for select using (is_published or public.can_edit_community(id));
create policy comm_admin_ins on public.communities for insert with check (public.is_platform_admin());
create policy comm_edit on public.communities for update using (public.can_edit_community(id)) with check (public.can_edit_community(id));
create policy comm_admin_del on public.communities for delete using (public.is_platform_admin());

create policy prof_self on public.profiles for select using (id = auth.uid() or public.is_platform_admin());
create policy prof_self_upd on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and is_platform_admin = (select p.is_platform_admin from public.profiles p where p.id = auth.uid()));

create policy mem_read on public.community_members for select using (user_id = auth.uid() or public.is_platform_admin());
create policy mem_admin on public.community_members for all using (public.is_platform_admin()) with check (public.is_platform_admin());

create policy cat_read on public.categories for select using (
  exists (select 1 from public.communities c where c.id = community_id and c.is_published) or public.can_edit_community(community_id));
create policy cat_write on public.categories for all using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));

create policy nb_read on public.neighborhoods for select using (
  exists (select 1 from public.communities c where c.id = community_id and c.is_published) or public.can_edit_community(community_id));
create policy nb_write on public.neighborhoods for all using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));

create policy pl_read on public.places for select using (
  (public.is_live(status, published_at) and exists (select 1 from public.communities c where c.id = community_id and c.is_published))
  or public.can_edit_community(community_id));
create policy pl_write on public.places for all using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));

create policy st_read on public.stories for select using (
  (public.is_live(status, published_at) and exists (select 1 from public.communities c where c.id = community_id and c.is_published))
  or public.can_edit_community(community_id));
create policy st_write on public.stories for all using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));

create policy sp_read on public.story_places for select using (
  exists (select 1 from public.stories s where s.id = story_id));
create policy sp_write on public.story_places for all using (
  exists (select 1 from public.stories s where s.id = story_id and public.can_edit_community(s.community_id)))
  with check (exists (select 1 from public.stories s where s.id = story_id and public.can_edit_community(s.community_id)));

create policy notes_rw on public.notes for all using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));

-- storage: public-read media bucket, writes limited to the community folder's editors
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media','media', true, 15728640, array['image/jpeg','image/png','image/webp','image/avif'])
on conflict (id) do nothing;

create policy media_read on storage.objects for select using (bucket_id = 'media');
create policy media_write on storage.objects for insert to authenticated with check (
  bucket_id = 'media' and public.can_edit_community(((storage.foldername(name))[1])::uuid));
create policy media_update on storage.objects for update to authenticated using (
  bucket_id = 'media' and public.can_edit_community(((storage.foldername(name))[1])::uuid));
create policy media_delete on storage.objects for delete to authenticated using (
  bucket_id = 'media' and public.can_edit_community(((storage.foldername(name))[1])::uuid));
