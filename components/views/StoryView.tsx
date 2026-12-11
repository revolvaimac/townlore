import Link from 'next/link';
import LocatorMap from '@/components/LocatorMap';
import { Sources } from '@/components/Sources';
import { ShareBar } from '@/components/public/ShareBar';
import { Gallery, Videos } from '@/components/public/Media';
import { Tags } from '@/components/public/Tags';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate } from '@/lib/text';
import { STORY_FORMATS } from '@/lib/content';
import type { Stop } from '@/lib/views';
import type { Community, Story } from '@/lib/types';

export function StoryView({ c, s, stops, start, url, children }: { c: Community; s: Story; stops: Stop[]; start: Stop | null; url: string; children?: React.ReactNode }) {
  const isTour = s.format === 'tour';
  const pts = stops.filter((p) => p.lat != null);
  const label = STORY_FORMATS.find((f) => f.id === s.format)?.label || 'Local story';
  return (
    <main className="mx-auto max-w-[44rem] px-4 py-12" data-testid="story-view">
      <Link href={`/${c.slug}/stories`} className="text-sm text-harbor hover:underline">← Town Journal</Link>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.16em] text-brick">{label}{s.historical_dates ? ` · ${s.historical_dates}` : ''}</p>
      <h1 className="mt-2 font-serif text-4xl leading-tight sm:text-5xl">{s.title}</h1>
      {s.subtitle && <p className="mt-3 font-serif text-xl italic text-muted">{s.subtitle}</p>}
      <p className="mt-4 text-sm text-muted" data-testid="byline">By {(s.author_name || c.curator_name) === c.curator_name ? <Link href={`/${c.slug}/steward`} className="text-ink underline-offset-2 hover:underline">{c.curator_name}, {(c.curator_title || 'Town steward and guide').toLowerCase()}</Link> : <span className="text-ink">{s.author_name}</span>}{s.published_at ? ` · ${formatDate(s.published_at)}` : ''}{s.updated_at && s.published_at && new Date(s.updated_at).getTime() - new Date(s.published_at).getTime() > 86400000 ? ` · Updated ${formatDate(s.updated_at)}` : ''}</p>
      {s.featured_image_url && (
        <figure className="mt-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.featured_image_url} alt={s.featured_image_alt || ''} className="w-full rounded-lg" />
          {s.image_credit && <figcaption className="mt-1 text-xs text-muted">{s.image_credit}</figcaption>}
        </figure>
      )}
      {isTour && (
        <section className="mt-8 rounded-xl border border-line bg-paper p-4 text-sm" data-testid="tour-box">
          <p className="font-semibold">Self-guided tour · {stops.length} stop{stops.length === 1 ? '' : 's'}</p>
          {start && <p className="mt-1">Start at <Link className="text-harbor underline" href={`/${c.slug}/places/${start.slug}`}>{start.name}</Link>{start.lat != null && <> · <a className="text-harbor underline" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${start.lat},${start.lng}`}>Directions to the start</a></>}</p>}
          {s.route_confirmed && (s.distance_text || s.duration_text) && <p className="mt-1" data-testid="tour-distance">{[s.distance_text, s.duration_text].filter(Boolean).join(' · ')}</p>}
          {s.start_note && <p className="mt-2 rounded-md bg-[#FBEBD5] px-3 py-2 text-[#7A4B12]"><span className="font-semibold">Access: </span>{s.start_note}</p>}
        </section>
      )}
      {s.body && <div className="prose-tl mt-8" dangerouslySetInnerHTML={{ __html: renderMarkdown(s.body) }} />}
      {pts.length > 0 && (
        <section className="mt-10" data-testid="story-stops">
          <h2 className="mb-3 font-serif text-2xl">{isTour ? 'The route' : 'Places in this story'}</h2>
          <LocatorMap points={pts.map((p) => ({ lng: p.lng!, lat: p.lat!, label: p.name }))} height={320} numbered={isTour} line={isTour} />
          {isTour && <p className="mt-1 text-xs text-muted">Dashed lines show the order of stops, not a walking path.</p>}
          {isTour ? (
            <ol className="mt-4 space-y-3">{stops.map((p) => (
              <li key={p.slug} className="flex gap-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-harbor text-xs font-bold text-white">{p.position}</span>
                <div><Link className="font-serif text-lg text-ink hover:underline" href={`/${c.slug}/places/${p.slug}`}>{p.name}</Link>{p.note && <p className="text-sm text-muted">{p.note}</p>}</div></li>
            ))}</ol>
          ) : <ul className="mt-3 flex flex-wrap gap-2">{stops.map((p) => <li key={p.slug}><Link className="chip" href={`/${c.slug}/places/${p.slug}`}>{p.name}</Link></li>)}</ul>}
        </section>
      )}
      <Tags community={c.slug} tags={s.tags} />
      <div className="mt-8"><ShareBar url={url} title={s.title} text={s.summary} image={s.featured_image_url} /></div>
      <Gallery items={s.gallery || []} alt={s.title} />
      <Videos items={s.videos || []} />
      <Sources sources={s.sources} />
      {children}
    </main>
  );
}
