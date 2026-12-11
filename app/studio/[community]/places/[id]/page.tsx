import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PlaceForm } from '@/components/studio/PlaceForm';
import { StudioBar } from '@/components/studio/StudioBar';
import { communityTags, loadEntity, loadStudio } from '@/lib/studio';
import type { Place } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditPlace({ params }: { params: { community: string; id: string } }) {
  const { sb, user, community, categories, neighborhoods } = await loadStudio(params.community);
  let row: Place | null = null;
  if (params.id !== 'new') {
    const { data } = await sb.from('places').select('*').eq('id', params.id).eq('community_id', community.id).maybeSingle();
    if (!data) notFound();
    row = data as Place;
  }
  const { values, state } = await loadEntity(sb, 'place', community.slug, row?.id || null, row as unknown as Record<string, unknown> | null, row ? `/${community.slug}/places/${row.slug}` : null, 'place');
  const tags = await communityTags(sb, community.id);
  const place = values as unknown as Place | null;
  return (
    <>
      <StudioBar community={community} email={user.email} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
        <h1 className="mb-6 mt-2 font-serif text-3xl">{row ? `Edit ${place?.name || row.name}` : 'Add a place'}</h1>
        <PlaceForm key={row?.id || 'new'} community={community} categories={categories} neighborhoods={neighborhoods} place={place} state={state} tagSuggestions={tags} />
      </main>
    </>
  );
}
