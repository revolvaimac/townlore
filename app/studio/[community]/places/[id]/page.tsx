import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PlaceForm } from '@/components/studio/PlaceForm';
import { StudioBar } from '@/components/studio/StudioBar';
import { communityTags, loadStudio } from '@/lib/studio';
import type { Place } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditPlace({ params }: { params: { community: string; id: string } }) {
  const { sb, user, community, categories, neighborhoods } = await loadStudio(params.community);
  let place: Place | null = null;
  if (params.id !== 'new') {
    const { data } = await sb.from('places').select('*').eq('id', params.id).eq('community_id', community.id).maybeSingle();
    if (!data) notFound();
    place = data as Place;
  }
  const tags = await communityTags(sb, community.id);
  return (
    <>
      <StudioBar community={community} email={user.email} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
        <h1 className="mb-6 mt-2 font-serif text-3xl">{place ? `Edit ${place.name}` : 'Add a place'}</h1>
        <PlaceForm key={place?.id || 'new'} community={community} categories={categories} neighborhoods={neighborhoods} place={place} tagSuggestions={tags} />
      </main>
    </>
  );
}
