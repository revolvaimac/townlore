-- Dec 18 2026: areas follow Howe Allen's list (email of Nov 10 2026). Nothing is deleted:
-- areas not on his list are set back to 'planned' (hidden from the public site).
do $$
declare cid uuid := (select id from public.communities where slug = 'fairhaven');
begin
  update public.neighborhoods set name = 'Fairhaven Center / Fort Phoenix', sort_order = 10 where community_id = cid and slug = 'fairhaven-center';
  update public.neighborhoods set sort_order = 20 where community_id = cid and slug = 'sconticut-neck';
  update public.neighborhoods set sort_order = 30 where community_id = cid and slug = 'west-island';
  update public.neighborhoods set sort_order = 50 where community_id = cid and slug = 'east-fairhaven';
  update public.neighborhoods set sort_order = 60 where community_id = cid and slug = 'north-fairhaven';
  update public.neighborhoods set name = 'Oxford Village / Poverty Point', sort_order = 70 where community_id = cid and slug = 'oxford';
  insert into public.neighborhoods (community_id, slug, name, sort_order, approval_status, published_at)
  select cid, v.slug, v.name, v.ord, 'published', now()
  from (values ('wilbur-point', 'Wilbur Point', 40), ('high-school-area', 'Fairhaven High School Area', 80), ('route-6-corridor', 'Route 6 Corridor', 90)) as v(slug, name, ord)
  where not exists (select 1 from public.neighborhoods n where n.community_id = cid and n.slug = v.slug);
  -- Places in areas that leave the public list move to the matching area on Howe's list.
  update public.places set neighborhood_id = (select id from public.neighborhoods where community_id = cid and slug = 'fairhaven-center')
    where community_id = cid and neighborhood_id in (select id from public.neighborhoods where community_id = cid and slug = 'harborfront');
  update public.places set neighborhood_id = (select id from public.neighborhoods where community_id = cid and slug = 'oxford')
    where community_id = cid and neighborhood_id in (select id from public.neighborhoods where community_id = cid and slug = 'poverty-point');
  update public.neighborhoods set approval_status = 'planned', sort_order = 200
    where community_id = cid and slug in ('harborfront', 'poverty-point', 'nasketucket', 'winsegansett-heights');
end $$;
