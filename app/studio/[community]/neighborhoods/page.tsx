import Link from 'next/link';
import { NeighborhoodEditor } from '@/components/studio/NeighborhoodEditor';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadStudio } from '@/lib/studio';
export const dynamic = 'force-dynamic';
export default async function Neighborhoods({ params }: { params: { community: string } }) {
  const { user, community, neighborhoods } = await loadStudio(params.community);
  return (<><StudioBar community={community} email={user.email} /><main className="mx-auto max-w-6xl px-4 py-8">
    <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
    <h1 className="mb-2 mt-2 font-serif text-3xl">Neighborhoods</h1>
    <p className="mb-6 text-sm text-muted">Draw each area the way locals know it. Areas can overlap. Visitors see them labeled as approximate unless you mark a boundary as official.</p>
    <NeighborhoodEditor community={community} neighborhoods={neighborhoods} />
  </main></>);
}
