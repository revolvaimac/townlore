import Link from 'next/link';
import { SettingsForm } from '@/components/studio/SettingsForm';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadStudio } from '@/lib/studio';
export const dynamic = 'force-dynamic';
export default async function Settings({ params }: { params: { community: string } }) {
  const { user, community } = await loadStudio(params.community);
  return (<><StudioBar community={community} email={user.email} /><main className="mx-auto max-w-6xl px-4 py-8">
    <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
    <h1 className="mb-6 mt-2 font-serif text-3xl">Town settings</h1>
    <SettingsForm c={community} />
  </main></>);
}
