import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Explore from '@/components/explore/Explore';
import { Masthead } from '@/components/Masthead';
import { getAtlas, getCommunity } from '@/lib/data';

export const revalidate = 60;

export async function generateMetadata({ params }: { params: { community: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community);
  if (!c) return {};
  return {
    title: `Discover ${c.name}`,
    description: c.intro?.slice(0, 160) || c.tagline || undefined,
    alternates: { canonical: `/${c.slug}` },
    openGraph: { title: `townlore ${c.name}`, description: c.tagline || undefined },
  };
}

export default async function CommunityPage({ params, searchParams }: { params: { community: string }; searchParams: { place?: string; q?: string; z?: string } }) {
  const atlas = await getAtlas(params.community);
  if (!atlas || !atlas.community.is_published) notFound();
  return (
    <>
      <Masthead community={atlas.community} active="explore" />
      <Explore {...atlas} initialPlace={searchParams.place || null} initialQuery={searchParams.q || null} initialZoom={searchParams.z ? Number(searchParams.z) || null : null} />
    </>
  );
}
