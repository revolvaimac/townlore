import Link from 'next/link';
import { NeighborhoodEditor } from '@/components/studio/NeighborhoodEditor';
import { StudioBar } from '@/components/studio/StudioBar';
import { draftIds, loadEntity, loadStudio } from '@/lib/studio';
import type { Neighborhood } from '@/lib/types';
export const dynamic = 'force-dynamic';
export default async function Neighborhoods({ params, searchParams }: { params: { community: string }; searchParams: { id?: string } }) {
  const { sb, user, community, neighborhoods } = await loadStudio(params.community);
  const wanted = searchParams.id === 'new' ? null : (neighborhoods.find((n) => n.id === searchParams.id) || neighborhoods[0] || null);
  const { values, state } = await loadEntity(sb, 'neighborhood', community.slug, wanted?.id || null, wanted as unknown as Record<string, unknown> | null, wanted ? `/${community.slug}?area=${wanted.slug}` : null, 'area');
  const [{ data: places }, drafts] = await Promise.all([
    sb.from('places').select('id,name,lat,lng,status,neighborhood_id').eq('community_id', community.id).neq('status', 'archived').not('lat', 'is', null),
    draftIds(sb, community.id),
  ]);
  return (<><StudioBar community={community} email={user.email} /><main className="mx-auto max-w-6xl px-4 py-8">
    <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
    <h1 className="mb-2 mt-2 font-serif text-3xl">Neighborhoods and areas</h1>
    <p className="mb-6 text-sm text-muted">Draw each area the way visitors will use it. Outlines are shown as approximate. Save a draft, preview it with the places it affects, then publish. An area appears on the public map only once it is published.</p>
    <NeighborhoodEditor key={wanted?.id || 'new'} community={community} neighborhoods={neighborhoods} area={values as unknown as Neighborhood | null} state={state} places={(places || []) as never} drafts={Array.from(drafts.keys())} />
  </main></>);
}
