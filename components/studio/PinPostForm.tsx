'use client';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { quickSavePlace } from '@/app/studio/publish';
import type { Category, Community, Neighborhood, Place } from '@/lib/types';
import { MarkdownField } from './MarkdownField';
import { PhotoField } from './PhotoField';
import { PinMap } from './PinMap';

const Step = ({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-line bg-paper p-5 sm:p-6">
    <div className="mb-4 flex items-start gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-harbor font-serif text-lg text-white">{n}</span>
      <div><h2 className="font-serif text-2xl leading-tight">{title}</h2>{hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}</div>
    </div>
    {children}
  </section>
);

/** The simple way to add a place: address → pin, name, area, photo, write-up, publish. */
export function PinPostForm({ community, categories, areas, place, isLive }:
  { community: Community; categories: Category[]; areas: Neighborhood[]; place: Place | null; isLive: boolean }) {
  const [pending, start] = useTransition();
  const [lat, setLat] = useState<number | null>(place?.lat ?? null);
  const [lng, setLng] = useState<number | null>(place?.lng ?? null);
  const [coordSrc, setCoordSrc] = useState(place?.coord_source || '');
  const [address, setAddress] = useState(place?.address || '');
  const [area, setArea] = useState(place?.neighborhood_id || '');
  const [photo, setPhoto] = useState(place?.featured_image_url || '');
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ url: string; published: boolean; id: string } | null>(null);
  const [savedId, setSavedId] = useState<string | null>(place?.id || null);
  const [live, setLive] = useState(isLive);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const publishNow = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value !== 'draft';
    const fd = new FormData(e.currentTarget);
    setErr(null);
    start(async () => {
      const r = await quickSavePlace(community.slug, savedId, fd, publishNow);
      if (!r.ok) { setErr(r.error); return; }
      setSavedId(r.id!); if (publishNow) setLive(true);
      setDone({ url: r.url!, published: publishNow, id: r.id! });
      if (!place) window.history.replaceState(null, '', `/studio/${community.slug}/write?id=${r.id}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5" data-testid="pin-post-form">
      {done && (
        <div className="rounded-2xl border border-[#9DBF92] bg-[#EEF5EA] p-5" role="status" data-testid="pin-post-done">
          <p className="font-serif text-2xl">{done.published ? 'It’s on the map.' : 'Saved as a draft.'}</p>
          <p className="mt-1 text-sm text-ink/80">{done.published ? 'Visitors can see the pin and read your write-up now.' : 'Only Studio can see it. Publish when you’re ready.'}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {done.published && <Link href={done.url} target="_blank" className="btn-primary" data-testid="pin-post-view">See it live ↗</Link>}
            <a href={`/studio/${community.slug}/write`} className="btn-ghost" data-testid="pp-another">Add another place</a>
            <Link href={`/studio/${community.slug}`} className="btn-ghost">Back to my places</Link>
          </div>
        </div>
      )}

      <Step n={1} title="Where is it?" hint="Type the street address and press Find. The pin drops on the map; drag it if it needs nudging. You can also just tap the map.">
        <PinMap big communitySlug={community.slug} center={[community.center_lng, community.center_lat]} zoom={community.default_zoom} lat={lat} lng={lng}
          initialQuery={place?.address || ''} label="Address" placeholder="e.g. 50 Center Street"
          onChange={(a, b, src, addr) => { setLat(a); setLng(b); if (src) setCoordSrc(src); if (addr) setAddress(addr); }} />
        <input type="hidden" name="lat" value={lat ?? ''} /><input type="hidden" name="lng" value={lng ?? ''} /><input type="hidden" name="coord_source" value={coordSrc} />
        <label className="label mt-4" htmlFor="address">Address shown to visitors</label>
        <input id="address" name="address" className="field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Fills in from the search" data-testid="pp-address" />
      </Step>

      <Step n={2} title="What is it called?">
        <input name="name" required defaultValue={place?.name || ''} className="field py-3 font-serif text-2xl" placeholder="e.g. Fort Phoenix" aria-label="Place name" data-testid="pp-name" />
        <p className="label mt-5">Which part of town?</p>
        <input type="hidden" name="neighborhood_id" value={area} />
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Area of town">{areas.map((a) => (
          <button key={a.id} type="button" role="radio" aria-checked={area === a.id} onClick={() => setArea(area === a.id ? '' : a.id)} data-testid="pp-area"
            className={`rounded-full border px-3.5 py-2 text-sm transition ${area === a.id ? 'border-harbor bg-harbor text-white' : 'border-line bg-white hover:border-harbor'}`}>{a.name}</button>
        ))}</div>
        <label className="label mt-5" htmlFor="category_id">What kind of place? (sets the map icon)</label>
        <select id="category_id" name="category_id" defaultValue={place?.category_id || ''} className="field py-2.5 text-base" data-testid="pp-category">
          <option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <label className="label mt-5" htmlFor="website_url">Website (optional)</label>
        <input id="website_url" name="website_url" type="url" defaultValue={place?.website_url || ''} className="field" placeholder="https://" />
      </Step>

      <Step n={3} title="Add a photo" hint="Optional. Use a photo you took or have permission to use.">
        <div className="max-w-md"><PhotoField communityId={community.id} name="featured_image_url" value={photo} onChange={setPhoto} label="Photo" alt={place?.featured_image_alt} credit={place?.image_credit} /></div>
      </Step>

      <Step n={4} title="Write about it" hint="As long as you like. A blank line starts a new paragraph. The first paragraph becomes the short introduction on the map card.">
        <MarkdownField name="body" defaultValue={place?.body} communityId={community.id} label="Your write-up" rows={18} />
      </Step>

      <div className="sticky bottom-0 z-30 -mx-4 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:rounded-2xl sm:border sm:p-4">
        {err && <p className="mb-2 rounded bg-[#FBF1EC] px-3 py-2 text-sm text-brick" role="alert" data-testid="pp-error">{err}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary px-6 py-3 text-base" value="publish" disabled={pending} data-testid="pp-publish">{pending ? 'Saving…' : live ? 'Update on the map' : 'Publish to the map'}</button>
          {!live && <button className="btn-ghost" value="draft" disabled={pending} data-testid="pp-draft">Save as draft</button>}
          {savedId && <Link href={`/studio/${community.slug}/places/${savedId}`} className="ml-auto text-sm text-harbor hover:underline">More options (full editor)</Link>}
        </div>
      </div>
    </form>
  );
}
