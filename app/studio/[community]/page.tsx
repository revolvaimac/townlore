import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { QuickNote } from '@/components/studio/QuickNote';
import { StatusPill } from '@/components/studio/StatusPill';
import { StudioBar } from '@/components/studio/StudioBar';
import { loadStudio } from '@/lib/studio';
import { formatDate } from '@/lib/text';

export const dynamic = 'force-dynamic';

export default async function Dashboard({ params }: { params: { community: string } }) {
  const { sb, user, isOwner, community: c, categories } = await loadStudio(params.community);
  const [{ data: places }, { data: stories }, { data: notes }, { count: pendingComments }] = await Promise.all([
    sb.from('places').select('id,name,status,lat,category_id,updated_at').eq('community_id', c.id).order('updated_at', { ascending: false }),
    sb.from('stories').select('id,title,status,published_at,updated_at').eq('community_id', c.id).order('updated_at', { ascending: false }),
    sb.from('notes').select('id,body,created_at').eq('community_id', c.id).order('created_at', { ascending: false }).limit(20),
    sb.from('comments').select('id', { count: 'exact', head: true }).eq('community_id', c.id).eq('status', 'pending'),
  ]);
  const cat = Object.fromEntries(categories.map((x) => [x.id, x]));
  return (
    <>
      <StudioBar community={c} email={user.email} />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="font-serif text-3xl">Welcome back{c.curator_name ? `, ${c.curator_name.split(' ')[0]}` : ''}.</h1>
        {!!pendingComments && <Link href={`/studio/${c.slug}/comments`} className="mt-4 block rounded-xl border border-brick/40 bg-[#FBF1EC] px-4 py-3 text-sm hover:border-brick" data-testid="pending-comments">{pendingComments} visitor post{pendingComments > 1 ? 's' : ''} (comments, questions, ratings) waiting for your review →</Link>}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <Link href={`/studio/${c.slug}/write`} className="flex items-center gap-3 rounded-xl bg-harbor p-5 text-white hover:bg-harborDark" data-testid="pin-a-place"><Icon name="pin" size={26} /><span><span className="block font-serif text-xl">Pin a place</span><span className="text-sm text-white/80">Type an address, write about it, publish</span></span></Link>
          <Link href={`/studio/${c.slug}/stories/new`} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-5 hover:border-harbor" data-testid="write-story"><Icon name="columns" size={26} /><span><span className="block font-serif text-xl">New journal post</span><span className="text-sm text-muted">Story, Howe’s pick or tour</span></span></Link>
          <Link href={`/studio/${c.slug}/neighborhoods`} className="flex items-center gap-3 rounded-xl border border-line bg-paper p-5 hover:border-harbor" data-testid="edit-areas"><Icon name="star" size={26} /><span><span className="block font-serif text-xl">Edit neighborhoods</span><span className="text-sm text-muted">Areas and outlines</span></span></Link>
        </div>
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <section>
            <div className="mb-3 flex items-baseline justify-between"><h2 className="font-serif text-2xl">Places</h2><span className="text-sm text-muted">{places?.length || 0}</span></div>
            <ul className="divide-y divide-line rounded-xl border border-line bg-paper">{(places || []).map((p) => (
              <li key={p.id}><Link href={`/studio/${c.slug}/write?id=${p.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand/50" data-testid="studio-place">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white" style={{ background: cat[p.category_id || '']?.color || '#2F5D7C' }}><Icon name={cat[p.category_id || '']?.icon || 'pin'} size={15} /></span>
                <span className="flex-1 font-serif">{p.name}</span>
                {p.lat == null && <span className="text-[11px] font-semibold uppercase text-brick">Needs pin</span>}
                <StatusPill status={p.status} />
              </Link></li>
            ))}</ul>
          </section>
          <section>
            <div className="mb-3 flex items-baseline justify-between"><h2 className="font-serif text-2xl">Stories</h2><span className="text-sm text-muted">{stories?.length || 0}</span></div>
            <ul className="divide-y divide-line rounded-xl border border-line bg-paper">{(stories || []).map((s) => (
              <li key={s.id}><Link href={`/studio/${c.slug}/stories/${s.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-sand/50" data-testid="studio-story">
                <span className="flex-1 font-serif">{s.title}</span>
                <StatusPill status={s.status} extra={s.status === 'scheduled' ? formatDate(s.published_at) : undefined} />
              </Link></li>
            ))}{!stories?.length && <li className="px-4 py-3 text-sm text-muted">No stories yet.</li>}</ul>
            <section id="notes" className="mt-8">
              <h2 className="mb-3 font-serif text-2xl">Notes</h2>
              <QuickNote community={c.slug} notes={notes || []} />
            </section>
          </section>
        </div>
        <nav className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6 text-sm">
          <Link className="btn-ghost" href={`/studio/${c.slug}/places/new`} data-testid="add-place">Add a place (full editor)</Link>
          <Link className="btn-ghost" href={`/studio/${c.slug}/comments`}>Comments &amp; ratings{pendingComments ? ` (${pendingComments})` : ''}</Link>
          <Link className="btn-ghost" href={`/studio/${c.slug}/categories`}>Categories</Link>
          <Link className="btn-ghost" href={`/studio/${c.slug}/neighborhoods`}>Neighborhoods</Link>
          {isOwner && <Link className="btn-ghost" href={`/studio/${c.slug}/team`} data-testid="team-link">Team and invitations</Link>}
          {isOwner && <Link className="btn-ghost" href={`/studio/${c.slug}/settings`}>Town settings</Link>}
          <Link className="btn-ghost" href="/studio/account">Your account</Link>
        </nav>
      </main>
    </>
  );
}
