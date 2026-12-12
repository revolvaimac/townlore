import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import { Conversation } from '@/components/public/Conversation';
import { StoryView } from '@/components/views/StoryView';
import { createPublicClient } from '@/lib/supabase/server';
import { getConversation, getCommunity, getStory } from '@/lib/data';
import { storyExtras } from '@/lib/views';
import { SITE_URL } from '@/lib/site';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: { community: string; slug: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community); if (!c) return {};
  const s = await getStory(c.id, params.slug); if (!s) return {};
  return {
    title: s.seo_title || s.title,
    description: s.seo_description || s.summary || undefined,
    alternates: { canonical: `/${c.slug}/stories/${s.slug}` },
    openGraph: { title: s.title, description: s.summary || undefined, type: 'article', images: s.featured_image_url ? [s.featured_image_url] : undefined },
  };
}

export default async function StoryPage({ params }: { params: { community: string; slug: string } }) {
  const c = await getCommunity(params.community);
  if (!c || !c.is_published) notFound();
  const s = await getStory(c.id, params.slug);
  if (!s) notFound();
  const [{ stops, start }, comments] = await Promise.all([storyExtras(createPublicClient(), s), getConversation({ story_id: s.id })]);
  const url = `${SITE_URL}/${c.slug}/stories/${s.slug}`;
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Article', headline: s.title, description: s.summary, datePublished: s.published_at, dateModified: s.updated_at, author: { '@type': 'Person', name: s.author_name || c.curator_name }, url, keywords: s.tags?.join(', ') || undefined, image: s.featured_image_url || undefined };
  return (
    <>
      <Masthead community={c} active="stories" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <StoryView c={c} s={s} stops={stops} start={start} url={url}>
        <Conversation target={{ story_id: s.id }} communityId={c.id} posts={comments} curator={c.curator_name} curatorTitle={c.curator_title} tags={s.tags} community={c.slug} noun="this story" share={{ url, title: s.title, text: s.summary, image: s.featured_image_url }} />
      </StoryView>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
