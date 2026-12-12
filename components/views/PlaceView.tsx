import Link from 'next/link';
import LocatorMap from '@/components/LocatorMap';
import { Sources } from '@/components/Sources';
import { Icon } from '@/components/Icon';
import { ShareBar } from '@/components/public/ShareBar';
import { Gallery, Videos } from '@/components/public/Media';
import { Tags } from '@/components/public/Tags';
import { StreetView } from '@/components/public/StreetView';
import { renderMarkdown } from '@/lib/markdown';
import { formatDate } from '@/lib/text';
import { VISIT_TAGS, STORY_FORMATS } from '@/lib/content';
import { distLabel, type Nearby, type StoryLink } from '@/lib/views';
import type { Category, Community, Neighborhood, Place } from '@/lib/types';

export function PlaceView({ c, p, cat, area, stories, nearby, url, children }:
  { c: Community; p: Place; cat: Category | null; area: Neighborhood | null; stories: StoryLink[]; nearby: Nearby[]; url: string; children?: React.ReactNode }) {
  const dest = p.access_lat != null && p.access_lng != null ? { lat: p.access_lat, lng: p.access_lng } : p.lat != null ? { lat: p.lat, lng: p.lng! } : null;
  const fmt = (f: string) => STORY_FORMATS.find((x) => x.id === f)?.label || 'Story';
  return (
    <main className="mx-auto max-w-3xl px-4 py-10" data-testid="place-view">
      <Link href={`/${c.slug}?place=${p.slug}`} className="text-sm text-harbor hover:underline">← Back to the map</Link>
      <p className="mt-6 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em]" style={{ color: cat?.color }}>
        {cat && <Icon name={cat.icon} size={14} />}{cat?.name}{area && <Link href={`/${c.slug}/areas/${area.slug}`} className="text-muted hover:underline" data-testid="place-area-link">· {area.name}</Link>}
      </p>
      <h1 className="mt-2 font-serif text-4xl leading-tight text-ink sm:text-5xl">{p.name}</h1>
      {p.why_stop && <p className="mt-3 font-serif text-xl italic text-ink/80" data-testid="why-stop">{p.why_stop}</p>}
      {p.address && p.show_address && <p className="mt-2 text-muted">{p.address}, {c.name}, {c.state}</p>}
      {p.visit_tags?.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5" data-testid="visit-tags">{p.visit_tags.map((t) => <li key={t} className="rounded-full bg-sand px-2.5 py-0.5 text-xs text-ink">{VISIT_TAGS.find((v) => v.id === t)?.label || t}</li>)}</ul>}
      {p.featured_image_url && (
        <figure className="mt-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.featured_image_url} alt={p.featured_image_alt || p.name} className="w-full rounded-lg" />
          {p.image_credit && <figcaption className="mt-1 text-xs text-muted">{p.image_credit}</figcaption>}
        </figure>
      )}
      <section className="mt-8 rounded-xl border border-line bg-paper p-4" data-testid="visit-box">
        {p.visit_details && <p className="text-sm text-ink"><span className="font-semibold">Visiting: </span>{p.visit_details}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {dest && <a className="btn-primary" href={`https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`} target="_blank" rel="noopener noreferrer" data-testid="directions">Directions{p.access_lat != null ? ' to public access' : ''}</a>}
          <Link className="btn-ghost" href={`/${c.slug}?place=${p.slug}&z=18`}>See it on the map</Link>
          {p.website_url && <a className="btn-ghost" href={p.website_url} target="_blank" rel="noopener noreferrer" data-testid="website">Official website ↗</a>}
        </div>
        {p.website_url && <p className="mt-2 text-xs text-muted">Website: {(() => { try { return new URL(p.website_url).hostname.replace(/^www\./, ''); } catch { return p.website_url; } })()}</p>}
        {p.access_note && <p className="mt-3 rounded-md bg-[#FBEBD5] px-3 py-2 text-sm text-[#7A4B12]" data-testid="access-note"><span className="font-semibold">Before you go: </span>{p.access_note}</p>}
      </section>
      {p.lat != null && <StreetView lat={p.lat} lng={p.lng!} name={p.name} height={340} className="mt-8" />}
      {p.summary && <p className="mt-8 font-serif text-xl leading-relaxed text-ink">{p.summary}</p>}
      {p.body && <div className="prose-tl mt-6" dangerouslySetInnerHTML={{ __html: renderMarkdown(p.body) }} />}
      <p className="mt-6 text-sm text-muted">{p.author_name ? `By ${p.author_name}` : ''}{p.updated_at ? ` · Updated ${formatDate(p.updated_at)}` : ''}</p>
      <Tags community={c.slug} tags={p.tags} />
      <div className="mt-6"><ShareBar url={url} title={`${p.name}, ${c.name}`} text={p.summary} image={p.featured_image_url} /></div>
      <Gallery items={p.gallery || []} alt={p.name} />
      <Videos items={p.videos || []} />
      {p.lat != null && <div className="mt-8"><LocatorMap points={[{ lng: p.lng!, lat: p.lat, label: p.name }]} icon={cat?.icon} color={cat?.color} /></div>}
      {stories.length > 0 && (
        <section className="mt-10" data-testid="place-stories">
          <h2 className="mb-3 font-serif text-2xl">In the Town Journal</h2>
          <ul className="space-y-3">{stories.map((s) => (
            <li key={s.slug}><Link href={`/${c.slug}/stories/${s.slug}`} className="block rounded-lg border border-line bg-paper p-4 hover:border-harbor"><span className="text-[11px] font-semibold uppercase tracking-wide text-brick">{fmt(s.format)}</span><span className="block font-serif text-lg">{s.title}</span>{s.summary && <span className="mt-1 block text-sm text-muted">{s.summary}</span>}</Link></li>
          ))}</ul>
        </section>
      )}
      {nearby.length > 0 && (
        <section className="mt-10" data-testid="nearby">
          <h2 className="mb-3 font-serif text-2xl">Nearby stops</h2>
          <ul className="flex flex-wrap gap-2">{nearby.map((n) => <li key={n.slug}><Link className="chip" href={`/${c.slug}/places/${n.slug}`}>{n.name} · {distLabel(n.meters)} away</Link></li>)}</ul>
          <p className="mt-1 text-xs text-muted">Straight-line distance.</p>
        </section>
      )}
      <Sources sources={p.sources} />
      {children}
    </main>
  );
}
