import Link from 'next/link';
import { CommentQueue } from '@/components/studio/CommentQueue';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadStudio } from '@/lib/studio';

export const dynamic = 'force-dynamic';

export default async function CommentsPage({ params, searchParams }: { params: { community: string }; searchParams: { show?: string } }) {
  const { sb, user, community: c } = await loadStudio(params.community);
  const show = (['pending', 'approved', 'rejected'] as const).find((x) => x === searchParams.show) || 'pending';
  const [{ data: rows }, { count: pendingCount }] = await Promise.all([
    sb.from('comments').select('id,author_name,body,status,created_at,kind,rating,is_author,reply,reply_name,place_id,story_id,neighborhood_id,places(name,slug),stories(title,slug),neighborhoods(name,slug)')
      .eq('community_id', c.id).eq('status', show).order('created_at', { ascending: show === 'pending' }).limit(200),
    sb.from('comments').select('id', { count: 'exact', head: true }).eq('community_id', c.id).eq('status', 'pending'),
  ]);
  type Row = { id: string; author_name: string; body: string | null; status: string; created_at: string; kind: string; rating: number | null; is_author: boolean; reply: string | null; reply_name: string | null;
    places: { name: string; slug: string } | null; stories: { title: string; slug: string } | null; neighborhoods: { name: string; slug: string } | null };
  const items = ((rows || []) as unknown as Row[]).map((r) => ({
    id: r.id, author_name: r.author_name, body: r.body, created_at: r.created_at, status: r.status, kind: r.kind, rating: r.rating,
    is_author: r.is_author, reply: r.reply, reply_name: r.reply_name,
    on: r.places ? { type: 'place', label: r.places.name, href: `/${c.slug}/places/${r.places.slug}` }
      : r.stories ? { type: 'story', label: r.stories.title, href: `/${c.slug}/stories/${r.stories.slug}` }
      : r.neighborhoods ? { type: 'area', label: r.neighborhoods.name, href: `/${c.slug}/areas/${r.neighborhoods.slug}` }
      : { type: 'the town', label: c.name, href: `/${c.slug}/areas` },
  }));
  return (
    <>
      <StudioBar community={c} email={user.email} />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Link href={`/studio/${c.slug}`} className="text-sm text-harbor hover:underline">← Studio</Link>
        <h1 className="mb-2 mt-2 font-serif text-3xl">Comments, questions and ratings</h1>
        <p className="mb-5 text-sm text-muted">Visitor comments, questions and ratings stay hidden until you approve them. Answer a question to publish your answer under it. To post your own comment or rating, open any place, area or story page while signed in: it goes live at once under your name.</p>
        <nav className="mb-5 flex gap-2" aria-label="Filter posts">
          {(['pending', 'approved', 'rejected'] as const).map((s) => (
            <Link key={s} href={`/studio/${c.slug}/comments?show=${s}`} aria-pressed={show === s} className="chip capitalize">{s}{s === 'pending' && pendingCount ? ` (${pendingCount})` : ''}</Link>
          ))}
        </nav>
        <CommentQueue community={c.slug} items={items} show={show} />
      </main>
    </>
  );
}
