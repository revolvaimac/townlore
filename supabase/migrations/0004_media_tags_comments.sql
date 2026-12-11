-- townlore 0004: tags, photo galleries, videos, public comments (curator-moderated), video uploads.

-- tags + media on places and stories ------------------------------------------------------------
alter table public.places
  add column if not exists tags text[] not null default '{}',
  add column if not exists gallery jsonb not null default '[]'::jsonb,  -- [{url, caption?, credit?}]
  add column if not exists videos jsonb not null default '[]'::jsonb;   -- [{url, caption?, mime?}]
alter table public.stories
  add column if not exists tags text[] not null default '{}',
  add column if not exists gallery jsonb not null default '[]'::jsonb,
  add column if not exists videos jsonb not null default '[]'::jsonb;
create index if not exists places_tags_gin on public.places using gin (tags);
create index if not exists stories_tags_gin on public.stories using gin (tags);

-- comments ----------------------------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  place_id uuid references public.places(id) on delete cascade,
  story_id uuid references public.stories(id) on delete cascade,
  author_name text not null check (char_length(btrim(author_name)) between 1 and 60),
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  constraint one_target check ((place_id is null) <> (story_id is null))
);
create index if not exists comments_place on public.comments (place_id, status, created_at);
create index if not exists comments_story on public.comments (story_id, status, created_at);
create index if not exists comments_queue on public.comments (community_id, status, created_at desc);

-- Visitors can only create pending comments on live items; community_id is derived from the target.
create or replace function public.comments_guard() returns trigger
language plpgsql set search_path = public as $$
declare cid uuid; recent int;
begin
  if tg_op = 'INSERT' then
    if new.place_id is not null then select community_id into cid from public.places where id = new.place_id;
    else select community_id into cid from public.stories where id = new.story_id; end if;
    if cid is null then raise exception 'That page is not available for comments.' using errcode = '42501'; end if;
    new.community_id := cid;
    new.created_at := now();
    if not public.can_edit_community(cid) then
      new.status := 'pending'; new.reviewed_at := null;
      select count(*) into recent from public.comments
        where community_id = cid and status = 'pending' and created_at > now() - interval '10 minutes';
      if recent >= 30 then raise exception 'Too many comments are waiting for review. Please try again later.' using errcode = '54000'; end if;
    end if;
  else
    if new.status is distinct from old.status then new.reviewed_at := now(); end if;
    new.community_id := old.community_id; new.place_id := old.place_id; new.story_id := old.story_id;
  end if;
  return new;
end $$;
create trigger t_comments_guard before insert or update on public.comments
  for each row execute function public.comments_guard();

alter table public.comments enable row level security;
create policy cm_read on public.comments for select using (
  (status = 'approved' and (
     exists (select 1 from public.places p where p.id = place_id)
     or exists (select 1 from public.stories s where s.id = story_id)))
  or public.can_edit_community(community_id));
create policy cm_insert on public.comments for insert to anon, authenticated with check (
  status = 'pending' or public.can_edit_community(community_id));
create policy cm_moderate on public.comments for update using (public.can_edit_community(community_id))
  with check (public.can_edit_community(community_id));
create policy cm_delete on public.comments for delete using (public.can_edit_community(community_id));
grant select, insert on public.comments to anon, authenticated;
grant update, delete on public.comments to authenticated;

-- media bucket: allow short videos recorded in Studio or uploaded (50 MB cap) -----------------------
update storage.buckets
   set file_size_limit = 52428800,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif',
                                  'video/mp4','video/webm','video/quicktime']
 where id = 'media';
