import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StoryForm } from '@/components/studio/StoryForm';
import { StudioBar } from '@/components/studio/StudioBar';
import { communityTags, loadStudio } from '@/lib/studio';
import type { Story } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function EditStory({ params }: { params: { community: string; id: string } }) {
  const { sb, user, community } = await loadStudio(params.community);
  let story: Story | null = null;
  if (params.id !== 'new') {
    const { data } = await sb.from('stories').select('*, story_places(place_id)').eq('id', params.id).eq('community_id', community.id).maybeSingle();
    if (!data) notFound();
    story = data as Story;
  }
  const { data: places } = await sb.from('places').select('id,name').eq('community_id', community.id).order('name');
  const tags = await communityTags(sb, community.id);
  return (
    <>
      <StudioBar community={community} email={user.email} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
        <h1 className="mb-6 mt-2 font-serif text-3xl">{story ? 'Edit story' : 'Write a story'}</h1>
        <StoryForm key={story?.id || 'new'} community={community} story={story} places={places || []} tagSuggestions={tags} />
      </main>
    </>
  );
}
