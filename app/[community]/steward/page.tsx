import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import { Gallery } from '@/components/public/Media';
import { getAtlas, getCommunity } from '@/lib/data';

export const revalidate = 60;
export async function generateMetadata({ params }: { params: { community: string } }): Promise<Metadata> {
  const c = await getCommunity(params.community);
  if (!c?.curator_name) return {};
  return { title: `${c.curator_name}, ${c.curator_title || 'Town steward and guide'} for ${c.name}` };
}

export default async function Steward({ params }: { params: { community: string } }) {
  const atlas = await getAtlas(params.community);
  if (!atlas || !atlas.community.is_published || !atlas.community.curator_name) notFound();
  const { community: c, stories } = atlas;
  const title = c.curator_title || 'Town steward and guide';
  const byHim = stories.filter((s) => s.status === 'published' && (s.author_name || c.curator_name) === c.curator_name);
  const initials = c.curator_name!.split(/\s+/).map((w) => w[0]).slice(0, 2).join('');
  return (<>
    <Masthead community={c} />
    <main className="mx-auto max-w-3xl px-4 py-10" data-testid="steward-page">
      <Link href={`/${c.slug}`} className="text-sm text-harbor hover:underline">← Back to {c.name}</Link>
      <div className="mt-6 flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        {c.curator_photo_url ? (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.curator_photo_url} alt={`${c.curator_name}, ${title}`} className="h-40 w-40 rounded-2xl object-cover" />
            {c.curator_photo_credit && <figcaption className="mt-1 text-[11px] text-muted">{c.curator_photo_credit}</figcaption>}
          </figure>
        ) : <span className="grid h-40 w-40 place-items-center rounded-2xl bg-harbor font-serif text-5xl text-white" aria-hidden>{initials}</span>}
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brick">{c.name} · {title}</p>
          <h1 className="mt-1 font-serif text-4xl">{c.curator_name}</h1>
          {c.presented_by && <p className="mt-2 text-sm text-muted">{c.presented_by}</p>}
          {c.curator_url && <a href={c.curator_url} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-3 inline-block">Website ↗</a>}
        </div>
      </div>
      {c.curator_bio_approved && c.curator_bio
        ? <div className="mt-8 whitespace-pre-line font-serif text-lg leading-relaxed" data-testid="steward-bio">{c.curator_bio}</div>
        : <p className="mt-8 font-serif text-lg leading-relaxed">{c.curator_name} is {c.name}’s {title.toLowerCase()} on townlore, choosing the places, stories and tours you’ll find here.</p>}
      <Gallery items={c.curator_photos || []} alt={c.curator_name!} />
      <section className="mt-10">
        <h2 className="mb-3 font-serif text-2xl">Explore with {c.curator_name!.split(' ')[0]}</h2>
        <div className="flex flex-wrap gap-2">
          <Link href={`/${c.slug}/guide`} className="btn-primary">▶ Take the guided tour</Link>
          <Link href={`/${c.slug}`} className="btn-ghost">Open the map</Link>
        </div>
        {byHim.length > 0 && <ul className="mt-6 space-y-3">{byHim.map((s) => <li key={s.id}><Link href={`/${c.slug}/stories/${s.slug}`} className="block rounded-lg border border-line bg-paper p-4 hover:border-harbor"><span className="font-serif text-lg">{s.title}</span>{s.summary && <span className="mt-1 block text-sm text-muted">{s.summary}</span>}</Link></li>)}</ul>}
      </section>
    </main>
    <Footer presentedBy={c.presented_by} />
  </>);
}
