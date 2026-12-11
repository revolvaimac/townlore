import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Footer, Masthead } from '@/components/Masthead';
import { getAtlas } from '@/lib/data';
import { formatDate } from '@/lib/text';

export const revalidate = 60;
export async function generateMetadata({ params }: { params: { community: string } }): Promise<Metadata> {
  return { title: `Stories`, alternates: { canonical: `/${params.community}/stories` } };
}

export default async function Stories({ params }: { params: { community: string } }) {
  const a = await getAtlas(params.community);
  if (!a || !a.community.is_published) notFound();
  const { community: c, stories } = a;
  return (
    <>
      <Masthead community={c} active="stories" />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-harbor">townlore {c.name}</p>
        <h1 className="mt-2 font-serif text-5xl">Stories</h1>
        {c.tagline && <p className="mt-3 font-serif text-lg italic text-muted">{c.tagline}</p>}
        <ul className="mt-10 divide-y divide-line">
          {stories.map((s) => (
            <li key={s.id} className="py-6">
              <Link href={`/${c.slug}/stories/${s.slug}`} className="group block" data-testid="story-item">
                <p className="text-xs text-muted">{formatDate(s.published_at)}{s.author_name ? ` · ${s.author_name}` : ''}</p>
                <h2 className="mt-1 font-serif text-2xl text-ink group-hover:text-harbor">{s.title}</h2>
                {s.subtitle && <p className="mt-1 font-serif italic text-muted">{s.subtitle}</p>}
                {s.summary && <p className="mt-2 text-[15px] text-ink/80">{s.summary}</p>}
              </Link>
            </li>
          ))}
          {!stories.length && <li className="py-6 text-muted">The first stories are being written.</li>}
        </ul>
      </main>
      <Footer presentedBy={c.presented_by} />
    </>
  );
}
