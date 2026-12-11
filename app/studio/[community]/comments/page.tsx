import Link from 'next/link';
import { CommentQueue } from '@/components/studio/CommentQueue';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadStudio } from '@/lib/studio';

export const dynamic = 'force-dynamic';

export default async function CommentsPage({ params, searchParams }: { params: { community: string }; searchParams: { show?: string } }) {
  const { sb, user, community: c } = await loadStudio(params.community);
  const show = (['pending', 'approved', 'rejected'] as const).find((x) => x === searchParams.show) || 'pending';
  const [{ data: rows }, { count: pendingCount }] = await Promise.all([
    sb.from('comments').select('id,author_name,body,status,created_at,place_id,story_id,places(name,slug),stories(title,slug)')
      .eq('community_id', c.id).eq('status', show).order('created_at', { ascending: show === 'pending' }).limit(200),
    sb.from('comments').select('id', { count: 'exact', head: true }).eq('community_id', c.id).eq('status', 'pending'),
  ]);
  type Row = { id: string; author_name: string; body: string; status: string; created_at: string; places: { name: string; slug: string } | null; stories: { title: string; slug: string } | null };
  const items = ((rows || []) as unknown as Row[]).map((r) => ({
    id: r.id, author_name: r.author_name, body: r.body, created_at: r.created_at, status: r.status,
    on: r.places ? { label: r.places.name, href: `/${c.slug}/places/${r.places.slug}` } : r.stories ? { label: r.stories.title, href: `/${c.slug}/stories/${r.stories.slug}` } : null,
  }));
  return (
    <>
      <StudioBar community={c} email={user.email} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Link href={`/studio/${c.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
        <h1 className="mb-2 mt-2 font-serif text-3xl">Comments</h1>
        <p className="mb-5 text-sm text-muted">Visitor comments stay hidden until you approve them.</p>
        <nav className="mb-5 flex gap-2" aria-label="Filter comments">
          {(['pending', 'approved', 'rejected'] as const).map((s) => (
            <Link key={s} href={`/studio/${c.slug}/comments?show=${s}`} aria-pressed={show === s} className="chip capitalize">{s}{s === 'pending' && pendingCount ? ` (${pendingCount})` : ''}</Link>
          ))}
        </nav>
        <CommentQueue community={c.slug} items={items} show={show} />
      </main>
    </>
  );
}
