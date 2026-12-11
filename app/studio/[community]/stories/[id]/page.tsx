import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StoryForm } from '@/components/studio/StoryForm';
import { StudioBar } from '@/components/studio/StudioBar';
import { communityTags, loadEntity, loadStudio } from '@/lib/studio';
import type { Story } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditStory({ params }: { params: { community: string; id: string } }) {
  const { sb, user, community } = await loadStudio(params.community);
  let row: Story | null = null;
  if (params.id !== 'new') {
    const { data } = await sb.from('stories').select('*, story_places(place_id,position,note)').eq('id', params.id).eq('community_id', community.id).maybeSingle();
    if (!data) notFound();
    row = data as Story;
  }
  const { values, state } = await loadEntity(sb, 'story', community.slug, row?.id || null, row as unknown as Record<string, unknown> | null, row ? `/${community.slug}/stories/${row.slug}` : null, 'story');
  const { data: places } = await sb.from('places').select('id,name,status').eq('community_id', community.id).neq('status', 'archived').order('name');
  const tags = await communityTags(sb, community.id);
  const story = values as unknown as Story | null;
  return (
    <>
      <StudioBar community={community} email={user.email} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
        <h1 className="mb-6 mt-2 font-serif text-3xl">{row ? 'Edit journal post' : 'New journal post'}</h1>
        <StoryForm key={row?.id || 'new'} community={community} story={story} places={places || []} state={state} tagSuggestions={tags} />
      </main>
    </>
  );
}
