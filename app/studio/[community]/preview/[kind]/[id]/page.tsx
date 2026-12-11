import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Masthead } from '@/components/Masthead';
import { PlaceView } from '@/components/views/PlaceView';
import { StoryView } from '@/components/views/StoryView';
import { loadStudio } from '@/lib/studio';
import { placeExtras, storyExtras } from '@/lib/views';
import { SITE_URL } from '@/lib/site';
import type { Place, Story } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false } };

/** Shows the saved draft exactly as visitors would see it once published. Editors only. */
export default async function Preview({ params }: { params: { community: string; kind: string; id: string } }) {
  const { sb, community: c } = await loadStudio(params.community);
  if (params.kind === 'neighborhood') redirect(`/studio/${c.slug}/neighborhoods?id=${params.id}`);
  if (params.kind !== 'place' && params.kind !== 'story') notFound();
  const table = params.kind === 'place' ? 'places' : 'stories';
  const { data: row } = await sb.from(table).select(params.kind === 'story' ? '*, story_places(place_id,position,note)' : '*').eq('id', params.id).eq('community_id', c.id).maybeSingle();
  if (!row) notFound();
  const { data: d } = await sb.from('content_drafts').select('data,updated_at').eq('entity_type', params.kind).eq('entity_id', params.id).maybeSingle();
  const merged = { ...(row as unknown as Record<string, unknown>), ...((d?.data as Record<string, unknown>) || {}) };
  const editUrl = `/studio/${c.slug}/${table}/${params.id}`;
  const banner = (
    <div className="sticky top-14 z-20 border-b border-[#E9C58F] bg-[#FBEBD5] px-4 py-2 text-sm text-[#7A4B12]" data-testid="preview-banner">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
        <strong>Preview.</strong>
        <span>{d ? 'This is the saved draft. Visitors can’t see it until you publish.' : (row as unknown as { status?: string }).status === 'published' ? 'No unpublished changes. This matches the live page.' : 'Not published. Visitors can’t see this.'}</span>
        <Link href={editUrl} className="ml-auto underline">Back to editing</Link>
      </div>
    </div>
  );
  if (params.kind === 'place') {
    const p = merged as unknown as Place;
    const extras = await placeExtras(sb, c, p);
    return (<><Masthead community={c} active="explore" />{banner}
      {p.lat == null && <p className="mx-auto mt-6 max-w-3xl rounded-md bg-[#FBEBD5] px-4 py-2 text-sm text-[#7A4B12]">This place has no pin yet, so it can’t be published or shown on the map.</p>}
      <PlaceView c={c} p={p} {...extras} url={`${SITE_URL}/${c.slug}/places/${p.slug}`} /></>);
  }
  const s = merged as unknown as Story & { place_links?: Story['story_places'] };
  if (s.place_links) s.story_places = s.place_links;
  if (!s.published_at) s.published_at = new Date().toISOString();
  const { stops, start } = await storyExtras(sb, s);
  return (<><Masthead community={c} active="stories" />{banner}<StoryView c={c} s={s} stops={stops} start={start} url={`${SITE_URL}/${c.slug}/stories/${s.slug}`} /></>);
}
