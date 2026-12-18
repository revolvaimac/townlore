import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PinPostForm } from '@/components/studio/PinPostForm';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadEntity, loadStudio } from '@/lib/studio';
import type { Place } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pin a place', robots: { index: false } };

export default async function Write({ params, searchParams }: { params: { community: string }; searchParams: { id?: string } }) {
  const { sb, user, community, categories, neighborhoods } = await loadStudio(params.community);
  let row: Place | null = null;
  if (searchParams.id) {
    const { data } = await sb.from('places').select('*').eq('id', searchParams.id).eq('community_id', community.id).maybeSingle();
    if (!data) notFound();
    row = data as Place;
  }
  const { values, state } = await loadEntity(sb, 'place', community.slug, row?.id || null, row as unknown as Record<string, unknown> | null, null, 'place');
  const place = (values as unknown as Place | null) || null;
  const areas = neighborhoods.filter((n) => n.approval_status === 'published' || n.id === place?.neighborhood_id);
  return (
    <>
      <StudioBar community={community} email={user.email} />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← My places</Link>
        <h1 className="mb-1 mt-2 font-serif text-4xl">{row ? `Edit ${place?.name || row.name}` : 'Pin a place'}</h1>
        <p className="mb-6 text-muted">{row ? (state.isLive ? 'This place is live. Changes show on the map when you press Update.' : 'This place is a draft. Only Studio can see it.') : 'Four quick steps. Your place gets a pin on the Fairhaven map and its own page with your write-up.'}</p>
        <PinPostForm key={row?.id || 'new'} community={community} categories={categories} areas={areas} place={place} isLive={state.isLive} />
      </main>
    </>
  );
}
