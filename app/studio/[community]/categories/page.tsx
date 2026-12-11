import Link from 'next/link';
import { CategoryEditor } from '@/components/studio/CategoryEditor';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadStudio } from '@/lib/studio';
export const dynamic = 'force-dynamic';
export default async function Categories({ params }: { params: { community: string } }) {
  const { user, community, categories } = await loadStudio(params.community);
  return (<><StudioBar community={community} email={user.email} /><main className="mx-auto max-w-5xl px-4 py-8">
    <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
    <h1 className="mb-2 mt-2 font-serif text-3xl">Categories</h1>
    <p className="mb-6 text-sm text-muted">Each category gets its own icon shape and color on the map, so visitors can tell them apart without relying on color alone.</p>
    <CategoryEditor community={community.slug} categories={categories} />
  </main></>);
}
