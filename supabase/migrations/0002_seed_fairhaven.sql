-- Fairhaven launch content. Facts and coordinates come from the cited sources; nothing invented.
with c as (
  insert into public.communities (slug,name,state,tagline,intro,curator_name,curator_bio,presented_by,center_lng,center_lat,default_zoom,max_bounds,boundary_query,boundary_source,is_published)
  values ('fairhaven','Fairhaven','Massachusetts',
    'History, architecture and coastal life, through the eyes of Howe Allen.',
    'Explore the history, architecture, neighborhoods and hidden stories of one of New England''s coastal communities. Settled in 1659 as part of Dartmouth and incorporated in 1812, Fairhaven shares a harbor, and a whaling and fishing heritage, with New Bedford across the Acushnet River.',
    'Howe Allen',
    'Howe Allen of The Howe Allen Group curates Townlore Fairhaven.',
    'Presented by The Howe Allen Group, powered by revolv.',
    -70.9042, 41.6375, 12.6, '[[-71.02,41.52],[-70.74,41.74]]'::jsonb,
    'Fairhaven, Bristol County, Massachusetts', 'OpenStreetMap contributors (ODbL), via Nominatim', true)
  returning id
), cats as (
  insert into public.categories (community_id,slug,name,icon,color,sort_order,description)
  select c.id, v.* from c, (values
    ('historic-landmarks','Historic landmarks','landmark','#8C4A3C',10,'Buildings and sites that shaped the town.'),
    ('architecture','Architecture','columns','#6B5B8C',20,'Notable buildings and the people who designed them.'),
    ('maritime-history','Maritime history','anchor','#2F5D7C',30,'Whaling, fishing, forts and the harbor.'),
    ('historic-homes','Historic homes','house','#9A6B3F',40,'Houses with a story.'),
    ('beaches','Beaches','wave','#3C8DA8',50,'Places to swim and walk the shore.'),
    ('parks','Parks & conservation','tree','#4F7A4A',60,'Parks, reservations and open space.'),
    ('trails','Walking & biking trails','trail','#7A8B3C',70,'Paths and rail trails.'),
    ('museums','Museums','museum','#5C6E7E',80,'Museums and visitor centers.'),
    ('churches','Churches','church','#7E5C6E',90,'Houses of worship.'),
    ('monuments','Monuments & public art','monument','#6E6E5C',100,'Memorials, monuments and art.'),
    ('food','Restaurants & cafés','cup','#B5653A',110,'Where to eat and drink.'),
    ('shops','Shops & local businesses','bag','#A0763A',120,'Local businesses.'),
    ('hidden-gems','Hidden gems','star','#C08A2E',130,'Small discoveries worth the detour.'),
    ('events','Community events','calendar','#9C4F6B',140,'Happenings around town.')
  ) as v(slug,name,icon,color,sort_order,description)
  returning id, slug
), nbs as (
  insert into public.neighborhoods (community_id,slug,name,sort_order,boundary_note)
  select c.id, v.slug, v.name, v.ord, 'Boundary not drawn yet. Community areas are approximate and drawn by the curator.' from c, (values
    ('fairhaven-center','Fairhaven Center',10),('north-fairhaven','North Fairhaven',20),('harborfront','Harborfront',30),
    ('east-fairhaven','East Fairhaven',40),('oxford','Oxford Village',50),('poverty-point','Poverty Point',60),
    ('nasketucket','Nasketucket',70),('sconticut-neck','Sconticut Neck',80),('west-island','West Island',90),
    ('winsegansett-heights','Winsegansett Heights',100)
  ) as v(slug,name,ord)
  returning id, slug
)
insert into public.places (community_id,slug,name,category_id,neighborhood_id,lat,lng,coord_source,address,summary,author_name,sources,status,published_at)
select c.id, p.slug, p.name, (select id from cats where cats.slug=p.cat),
       (select id from nbs where nbs.slug=p.nb), p.lat, p.lng, p.csrc, p.addr, p.summary, p.author, p.sources::jsonb, p.status,
       case when p.status='published' then now() end
from c, (values
 ('millicent-library','Millicent Library','historic-landmarks','fairhaven-center',41.63572,-70.90344,'Wikipedia / NRHP','45 Center Street',
  'Dedicated on January 30, 1893, the Millicent Library was given to Fairhaven by the family of Millicent Gifford Rogers and built in her memory. Boston architect Charles Brigham designed it, and it was listed on the National Register of Historic Places in 1986.',
  'townlore editors','[{"label":"Millicent Library, Wikipedia","url":"https://en.wikipedia.org/wiki/Millicent_Library"}]','published'),
 ('fairhaven-town-hall','Fairhaven Town Hall','historic-landmarks','fairhaven-center',41.63639,-70.90389,'Wikipedia / NRHP','40 Center Street',
  'Built in 1892 to designs by Charles Brigham, Town Hall was given to the town by Henry Huttleston Rogers, one of Fairhaven''s great benefactors. It joined the National Register of Historic Places in 1981 and has carried a preservation restriction since 1998.',
  'townlore editors','[{"label":"Fairhaven Town Hall, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven_Town_Hall"}]','published'),
 ('unitarian-memorial-church','Unitarian Memorial Church','churches','fairhaven-center',41.63361,-70.90250,'Wikipedia / NRHP','102 Green Street',
  'Henry H. Rogers financed this church in memory of his mother, again turning to architect Charles Brigham. Published sources give its date as 1901 or 1904. It was listed on the National Register of Historic Places in 1996.',
  'townlore editors','[{"label":"Unitarian Memorial Church, Wikipedia","url":"https://en.wikipedia.org/wiki/Unitarian_Memorial_Church"}]','published'),
 ('fairhaven-high-school','Fairhaven High School','architecture','fairhaven-center',41.64306,-70.90611,'Wikipedia / NRHP','12 Huttleston Avenue',
  'Another Charles Brigham design, the high school building was donated by Henry Huttleston Rogers and opened in 1906. It was listed on the National Register of Historic Places in 1981.',
  'townlore editors','[{"label":"Fairhaven High School, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven_High_School"}]','published'),
 ('fort-phoenix','Fort Phoenix','maritime-history',null,41.62417,-70.90222,'Wikipedia / NRHP',null,
  'Guarding the entrance to the Fairhaven and New Bedford harbor, the fort dates to 1775. The Battle of Fairhaven was fought just offshore on May 14, 1775. British forces destroyed the fort in 1778; it took the name Fort Phoenix in 1784 and was bombarded by HMS Nimrod in 1814. Cara Rogers Broughton donated the site to the town in 1926.',
  'townlore editors','[{"label":"Fort Phoenix, Wikipedia","url":"https://en.wikipedia.org/wiki/Fort_Phoenix"},{"label":"Fairhaven, Massachusetts, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven,_Massachusetts"}]','published'),
 ('fort-phoenix-state-reservation','Fort Phoenix State Reservation','beaches',null,41.62417,-70.89889,'Wikipedia',null,
  'A 28-acre state reservation beside Fort Phoenix with a half-mile beachfront on Buzzards Bay for swimming, hiking and picnicking. It is managed by the Massachusetts Department of Conservation and Recreation.',
  'townlore editors','[{"label":"Fort Phoenix State Reservation, Wikipedia","url":"https://en.wikipedia.org/wiki/Fort_Phoenix_State_Reservation"}]','published'),
 ('whitfield-manjiro-friendship-house','Whitfield-Manjiro Friendship House','historic-homes','fairhaven-center',null,null,null,'11 Cherry Street',
  'The home of Captain William Whitfield, where Manjiro Nakahama, remembered as the first Japanese person to live in America, spent his first night in the United States. Tours are arranged through the Whitfield-Manjiro Friendship Society.',
  'townlore editors','[{"label":"The Manjiro House, Whitfield-Manjiro Friendship Society","url":"https://whitfield-manjiro.org/the-manjiro-house"}]','draft'),
 ('phoenix-rail-trail','Phoenix Rail Trail','trails',null,null,null,null,null,
  'A 5.2-mile bike path on the former Fairhaven Branch Railroad right-of-way, connecting Fairhaven Center with Mattapoisett Center.',
  'townlore editors','[{"label":"Fairhaven, Massachusetts, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven,_Massachusetts"}]','draft'),
 ('west-island-town-beach','West Island Town Beach','beaches','west-island',null,null,null,null,null,'townlore editors','[]','draft'),
 ('old-stone-schoolhouse','Old Stone Schoolhouse','historic-landmarks',null,null,null,null,null,null,'townlore editors','[]','draft'),
 ('working-waterfront','Fairhaven''s working waterfront','maritime-history','harborfront',null,null,null,null,
  'Fairhaven shares its whaling and fishing heritage with New Bedford. Commercial wharves, a yacht club and several marinas line the harbor.',
  'townlore editors','[{"label":"Fairhaven, Massachusetts, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven,_Massachusetts"}]','draft'),
 ('historic-oxford-village','Historic Oxford Village','historic-landmarks','oxford',null,null,null,null,null,'townlore editors','[]','draft')
) as p(slug,name,cat,nb,lat,lng,csrc,addr,summary,author,sources,status);

-- launch story, sourced
with c as (select id from public.communities where slug='fairhaven'),
s as (
  insert into public.stories (community_id,slug,title,subtitle,summary,body,author_name,historical_dates,sources,status,published_at,is_featured,seo_description)
  select c.id,'charles-brigham-and-the-rogers-gifts',
   'Charles Brigham and the Rogers gifts',
   'How one architect and one family shaped the heart of Fairhaven',
   'Town Hall, the Millicent Library, the Unitarian Memorial Church and the high school share an architect and a family of benefactors.',
$md$Walk the few blocks around Center Street and you pass four buildings with something in common. Each was designed by the Boston architect **Charles Brigham**, and each came to Fairhaven as a gift from the family of **Henry Huttleston Rogers** (1840–1909), the Fairhaven native who became a key figure in John D. Rockefeller's Standard Oil trust.

## Town Hall, 1892

Rogers gave the town its Town Hall at 40 Center Street, built in 1892. It was listed on the National Register of Historic Places in 1981.

## The Millicent Library, 1893

Across the street, the Millicent Library was donated by the Rogers family in memory of Millicent Gifford Rogers. Its cornerstone was laid in September 1891 and it was dedicated on January 30, 1893.

## Unitarian Memorial Church

On Green Street, Rogers financed the Unitarian Memorial Church in memory of his mother. Published sources disagree on its date, giving both 1901 and 1904.

## Fairhaven High School, 1906

The high school building on Huttleston Avenue, donated by Rogers, opened in 1906.

> Henry H. Rogers and his wife, Abbie Gifford Rogers, funded many local projects, including the high school, Town Hall and the Millicent Library.

Start at Town Hall, cross to the library, then walk south to Green Street and north to Huttleston Avenue to see all four.$md$,
   'townlore editors','1892–1906',
   '[{"label":"Fairhaven Town Hall, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven_Town_Hall"},{"label":"Millicent Library, Wikipedia","url":"https://en.wikipedia.org/wiki/Millicent_Library"},{"label":"Unitarian Memorial Church, Wikipedia","url":"https://en.wikipedia.org/wiki/Unitarian_Memorial_Church"},{"label":"Fairhaven High School, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven_High_School"},{"label":"Fairhaven, Massachusetts, Wikipedia","url":"https://en.wikipedia.org/wiki/Fairhaven,_Massachusetts"}]'::jsonb,
   'published', now(), true,
   'Four Center Street landmarks in Fairhaven, Massachusetts share architect Charles Brigham and benefactor Henry H. Rogers.'
  from c returning id
)
insert into public.story_places (story_id, place_id)
select s.id, p.id from s, public.places p
where p.slug in ('fairhaven-town-hall','millicent-library','unitarian-memorial-church','fairhaven-high-school');
