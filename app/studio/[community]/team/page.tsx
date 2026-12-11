import Link from 'next/link';
import { redirect } from 'next/navigation';
import { StudioBar } from '@/components/studio/StudioBar';
import { TeamManager } from '@/components/studio/TeamManager';
import { loadStudio } from '@/lib/studio';
export const dynamic = 'force-dynamic';
export default async function Team({ params }: { params: { community: string } }) {
  const { sb, user, isOwner, community } = await loadStudio(params.community);
  if (!isOwner) redirect(`/studio/${community.slug}`);
  const [{ data: members }, { data: invites }] = await Promise.all([
    sb.rpc('community_team', { cid: community.id }),
    sb.from('community_invites').select('id,email,display_name,role,created_at,expires_at,accepted_at,revoked_at').eq('community_id', community.id).order('created_at', { ascending: false }).limit(100),
  ]);
  return (<><StudioBar community={community} email={user.email} /><main className="mx-auto max-w-6xl px-4 py-8">
    <Link href={`/studio/${community.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
    <h1 className="mb-6 mt-2 font-serif text-3xl">Team and invitations</h1>
    <TeamManager community={community.slug} me={user.id} members={(members || []) as never} invites={(invites || []) as never} />
  </main></>);
}
