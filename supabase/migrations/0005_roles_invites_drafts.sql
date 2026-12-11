-- townlore 0005: town roles (owner/editor), invite-only accounts, Draft → Preview → Publish with
-- revision history, visitor-catalog fields, areas, journal formats and tours.

-- 1. Roles ------------------------------------------------------------------------------------------
-- Owners are members with is_owner = true; everyone else is an editor. ('curator' is retired.)
update public.community_members set role = 'editor' where role = 'curator';
alter table public.community_members alter column role set default 'editor';
alter table public.community_members add column if not exists is_owner boolean not null default false;
alter table public.community_members add column if not exists invited_by uuid references auth.users(id) on delete set null;

create or replace function public.can_admin_community(cid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_platform_admin()
      or exists (select 1 from public.community_members m where m.community_id = cid and m.user_id = auth.uid() and m.is_owner)
$$;

create policy mem_owner_read on public.community_members for select using (public.can_admin_community(community_id));
create policy mem_owner_update on public.community_members for update using (public.can_admin_community(community_id)) with check (public.can_admin_community(community_id));
create policy mem_owner_delete on public.community_members for delete using (public.can_admin_community(community_id));

-- co-members can see each other's display names (for "last edited by")
create or replace function public.is_comember(other uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.community_members a join public.community_members b on a.community_id = b.community_id
                 where a.user_id = auth.uid() and b.user_id = other)
$$;
create policy prof_comember on public.profiles for select using (public.is_comember(id));

-- town settings are owner-only from now on
alter policy comm_edit on public.communities using (public.can_admin_community(id)) with check (public.can_admin_community(id));

-- team listing with emails, for owners only
create or replace function public.community_team(cid uuid)
returns table (user_id uuid, email text, display_name text, role text, joined_at timestamptz, last_sign_in_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.can_admin_community(cid) then raise exception 'Only town owners can see the team.' using errcode = '42501'; end if;
  return query select m.user_id, u.email::text, p.display_name, case when m.is_owner then 'owner' else 'editor' end, m.created_at, u.last_sign_in_at
    from public.community_members m join auth.users u on u.id = m.user_id left join public.profiles p on p.id = m.user_id
    where m.community_id = cid order by m.role, u.email;
end $$;
revoke execute on function public.community_team(uuid) from public, anon;
grant execute on function public.community_team(uuid) to authenticated;

-- 2. Invitations ------------------------------------------------------------------------------------
create table if not exists public.community_invites (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  display_name text,
  role text not null default 'editor' check (role in ('owner','editor')),
  token_hash text not null unique,
  invited_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz
);
create index if not exists invites_comm on public.community_invites (community_id, created_at desc);
alter table public.community_invites enable row level security;
create policy inv_owner on public.community_invites for all using (public.can_admin_community(community_id)) with check (public.can_admin_community(community_id));

-- What an invite link shows before sign-in.
create or replace function public.invite_info(p_token text)
returns table (community_slug text, community_name text, email text, display_name text, role text, state text, has_account boolean)
language plpgsql stable security definer set search_path = public, auth, extensions as $$
declare i public.community_invites;
begin
  select * into i from public.community_invites where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if i.id is null then return; end if;
  return query select c.slug, c.name, i.email, i.display_name, i.role,
    case when i.revoked_at is not null then 'revoked' when i.accepted_at is not null then 'accepted' when i.expires_at < now() then 'expired' else 'open' end,
    exists (select 1 from auth.users u where lower(u.email) = lower(i.email))
    from public.communities c where c.id = i.community_id;
end $$;

-- Signed-in user whose email matches the invite joins the town.
create or replace function public.accept_invite(p_token text) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare i public.community_invites; me text; slug text;
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '42501'; end if;
  select * into i from public.community_invites where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if i.id is null or i.revoked_at is not null then raise exception 'This invitation is no longer valid.' using errcode = '42501'; end if;
  if i.accepted_at is not null and i.accepted_by is distinct from auth.uid() then raise exception 'This invitation was already used.' using errcode = '42501'; end if;
  if i.expires_at < now() and i.accepted_at is null then raise exception 'This invitation has expired. Ask for a new one.' using errcode = '42501'; end if;
  select email into me from auth.users where id = auth.uid();
  if lower(me) <> lower(i.email) then raise exception 'This invitation is for %. Sign in with that email.', i.email using errcode = '42501'; end if;
  insert into public.community_members (community_id, user_id, role, is_owner, invited_by) values (i.community_id, auth.uid(), 'editor', i.role = 'owner', i.invited_by)
    on conflict (community_id, user_id) do update set is_owner = excluded.is_owner;
  update public.community_invites set accepted_at = coalesce(accepted_at, now()), accepted_by = auth.uid() where id = i.id;
  if i.display_name is not null then update public.profiles set display_name = coalesce(nullif(display_name, split_part(me,'@',1)), i.display_name) where id = auth.uid(); end if;
  select c.slug into slug from public.communities c where c.id = i.community_id;
  return slug;
end $$;
revoke execute on function public.accept_invite(text) from public, anon;
grant execute on function public.accept_invite(text) to authenticated;

-- First-time invitees set their own password from the invite link (the link itself is the proof,
-- so no confirmation email is needed). Existing accounts sign in instead.
create or replace function public.claim_invite_account(p_token text, p_password text, p_name text default null) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare i public.community_invites; uid uuid := gen_random_uuid(); nm text;
begin
  select * into i from public.community_invites where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if i.id is null or i.revoked_at is not null or i.accepted_at is not null or i.expires_at < now() then
    raise exception 'This invitation is no longer valid.' using errcode = '42501'; end if;
  if exists (select 1 from auth.users where lower(email) = lower(i.email)) then
    raise exception 'An account already exists for %. Sign in instead.', i.email using errcode = '23505'; end if;
  if char_length(coalesce(p_password,'')) < 10 then raise exception 'Use a password of at least 10 characters.' using errcode = '22023'; end if;
  nm := coalesce(nullif(btrim(p_name), ''), i.display_name, split_part(i.email,'@',1));
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, phone_change, phone_change_token, reauthentication_token, is_sso_user, is_anonymous)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', lower(i.email), extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('display_name', nm), now(), now(), '', '', '', '', '', '', '', '', false, false);
  insert into auth.identities (id, user_id, provider, provider_id, identity_data, created_at, updated_at, last_sign_in_at)
  values (gen_random_uuid(), uid, 'email', uid::text, jsonb_build_object('sub', uid::text, 'email', lower(i.email), 'email_verified', true), now(), now(), now());
  insert into public.profiles (id, display_name) values (uid, nm) on conflict (id) do update set display_name = excluded.display_name;
  insert into public.community_members (community_id, user_id, role, is_owner, invited_by) values (i.community_id, uid, 'editor', i.role = 'owner', i.invited_by);
  update public.community_invites set accepted_at = now(), accepted_by = uid where id = i.id;
  return lower(i.email);
end $$;
revoke execute on function public.claim_invite_account(text, text, text) from public;
grant execute on function public.claim_invite_account(text, text, text) to anon, authenticated;

-- 3. Drafts and revisions ---------------------------------------------------------------------------
create table if not exists public.content_drafts (
  entity_type text not null check (entity_type in ('place','story','neighborhood')),
  entity_id uuid not null,
  community_id uuid not null references public.communities(id) on delete cascade,
  data jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (entity_type, entity_id)
);
alter table public.content_drafts enable row level security;
create policy drafts_rw on public.content_drafts for all using (public.can_edit_community(community_id)) with check (public.can_edit_community(community_id));

create table if not exists public.content_revisions (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('place','story','neighborhood')),
  entity_id uuid not null,
  community_id uuid not null references public.communities(id) on delete cascade,
  action text not null check (action in ('publish','unpublish','revert')),
  data jsonb not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists revisions_entity on public.content_revisions (entity_type, entity_id, created_at desc);
alter table public.content_revisions enable row level security;
create policy rev_read on public.content_revisions for select using (public.can_edit_community(community_id));
create policy rev_insert on public.content_revisions for insert with check (public.can_edit_community(community_id) and created_by = auth.uid());


alter table public.places add column if not exists published_by uuid references auth.users(id) on delete set null;
alter table public.stories add column if not exists published_by uuid references auth.users(id) on delete set null;
alter table public.neighborhoods add column if not exists published_by uuid references auth.users(id) on delete set null,
  add column if not exists published_at timestamptz;

-- 4. Visitor catalog fields -------------------------------------------------------------------------
alter table public.places
  add column if not exists featured_image_alt text,
  add column if not exists why_stop text,
  add column if not exists visit_details text,
  add column if not exists access_note text,
  add column if not exists access_lat double precision,
  add column if not exists access_lng double precision,
  add column if not exists access_source text,
  add column if not exists route_geojson jsonb,
  add column if not exists route_source text,
  add column if not exists website_url text,
  add column if not exists extra_category_ids uuid[] not null default '{}',
  add column if not exists extra_area_ids uuid[] not null default '{}',
  add column if not exists visit_tags text[] not null default '{}',
  add column if not exists is_pick boolean not null default false,
  add column if not exists pick_rank int;
alter table public.places add constraint visit_tags_vocab check (visit_tags <@ array['free','outdoors','family-friendly','accessible','dog-friendly','seasonal']::text[]);

-- Areas: approval, extent, source note. Planned areas stay in Studio only.
alter table public.neighborhoods
  add column if not exists extent jsonb,
  add column if not exists source_note text,
  add column if not exists approval_status text not null default 'planned' check (approval_status in ('planned','published'));
alter policy nb_read on public.neighborhoods using (
  (approval_status = 'published' and exists (select 1 from public.communities c where c.id = community_id and c.is_published))
  or public.can_edit_community(community_id));

-- 5. Journal formats and tours ----------------------------------------------------------------------
alter table public.stories
  add column if not exists format text not null default 'local' check (format in ('local','picks','tour')),
  add column if not exists featured_image_alt text,
  add column if not exists start_place_id uuid references public.places(id) on delete set null,
  add column if not exists start_note text,
  add column if not exists distance_text text,
  add column if not exists duration_text text,
  add column if not exists route_confirmed boolean not null default false;
alter table public.story_places
  add column if not exists position int not null default 0,
  add column if not exists note text;
