-- townlore 0007: interactive conversation. Comments, questions and 1-5 star ratings on places, stories,
-- areas and the whole town. Visitors' posts are held as pending until an author approves them; authors
-- (signed-in Studio editors) post at once under their own name, can rate, and can answer publicly.

alter table public.comments
  add column if not exists kind text not null default 'comment',
  add column if not exists rating smallint,
  add column if not exists neighborhood_id uuid references public.neighborhoods(id) on delete cascade,
  add column if not exists is_author boolean not null default false,
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists reply text,
  add column if not exists reply_name text,
  add column if not exists replied_at timestamptz;

alter table public.comments alter column body drop not null;
alter table public.comments drop constraint if exists one_target;
alter table public.comments drop constraint if exists comments_body_check;
alter table public.comments add constraint comments_kind_check check (kind in ('comment','question'));
alter table public.comments add constraint comments_rating_check check (rating is null or rating between 1 and 5);
alter table public.comments add constraint comments_body_len check (body is null or char_length(btrim(body)) between 2 and 2000);
alter table public.comments add constraint comments_has_content check (body is not null or (rating is not null and kind = 'comment'));
alter table public.comments add constraint comments_reply_len check (reply is null or char_length(btrim(reply)) between 1 and 2000);
-- At most one target. None = the whole town.
alter table public.comments add constraint comments_one_target check (num_nonnulls(place_id, story_id, neighborhood_id) <= 1);
create index if not exists comments_area on public.comments (neighborhood_id, status, created_at);

alter table public.neighborhoods add column if not exists tags text[] not null default '{}';

create or replace function public.comments_guard() returns trigger
language plpgsql set search_path = public as $$
declare cid uuid; recent int; editor boolean;
begin
  if tg_op = 'INSERT' then
    -- Runs as the caller, so RLS hides unpublished targets from visitors.
    if new.place_id is not null then select community_id into cid from public.places where id = new.place_id;
    elsif new.story_id is not null then select community_id into cid from public.stories where id = new.story_id;
    elsif new.neighborhood_id is not null then select community_id into cid from public.neighborhoods where id = new.neighborhood_id;
    else select id into cid from public.communities where id = new.community_id; end if;
    if cid is null then raise exception 'That page is not available for comments.' using errcode = '42501'; end if;
    new.community_id := cid;
    new.created_at := now();
    editor := public.can_edit_community(cid);
    if editor then
      new.is_author := true; new.user_id := auth.uid(); new.status := 'approved'; new.reviewed_at := now();
      new.reply := null; new.reply_name := null; new.replied_at := null;
    else
      new.is_author := false; new.user_id := null; new.status := 'pending'; new.reviewed_at := null;
      new.reply := null; new.reply_name := null; new.replied_at := null;
      select count(*) into recent from public.comments
        where community_id = cid and status = 'pending' and created_at > now() - interval '10 minutes';
      if recent >= 30 then raise exception 'Too many posts are waiting for review. Please try again later.' using errcode = '54000'; end if;
    end if;
  else
    if new.status is distinct from old.status then new.reviewed_at := now(); end if;
    if new.reply is distinct from old.reply then new.replied_at := case when new.reply is null then null else now() end; end if;
    new.community_id := old.community_id; new.place_id := old.place_id; new.story_id := old.story_id;
    new.neighborhood_id := old.neighborhood_id; new.is_author := old.is_author; new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

-- Public can read approved posts on targets it can see. Pending and rejected posts: editors only.
alter policy cm_read on public.comments using (
  (status = 'approved' and (
     (place_id is not null and exists (select 1 from public.places p where p.id = place_id))
     or (story_id is not null and exists (select 1 from public.stories s where s.id = story_id))
     or (neighborhood_id is not null and exists (select 1 from public.neighborhoods n where n.id = neighborhood_id))
     or (num_nonnulls(place_id, story_id, neighborhood_id) = 0 and exists (select 1 from public.communities c where c.id = community_id))))
  or public.can_edit_community(community_id));
