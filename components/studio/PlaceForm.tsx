'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteItem, savePlace } from '@/app/studio/actions';
import type { Category, Community, Neighborhood, Place } from '@/lib/types';
import { sourcesToText } from '@/lib/text';
import { MarkdownField } from './MarkdownField';
import { PhotoField } from './PhotoField';
import { PinMap } from './PinMap';
import { TagsField } from './TagsField';
import { GalleryField } from './GalleryField';
import { VideoField } from './VideoField';
import { PublishFields } from './PublishFields';

export function PlaceForm({ community, categories, neighborhoods, place, tagSuggestions = [] }: { community: Community; categories: Category[]; neighborhoods: Neighborhood[]; place: Place | null; tagSuggestions?: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [lat, setLat] = useState<number | null>(place?.lat ?? null);
  const [lng, setLng] = useState<number | null>(place?.lng ?? null);
  const [coordSrc, setCoordSrc] = useState(place?.coord_source || '');
  const [address, setAddress] = useState(place?.address || '');
  const [photo, setPhoto] = useState(place?.featured_image_url || '');

  const submit = (f: FormData) => start(async () => {
    setMsg(null);
    const r = await savePlace(community.slug, place?.id || null, f);
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    setMsg({ ok: true, text: 'Saved.' });
    if (!place) router.replace(`/studio/${community.slug}/places/${r.id}?saved=1`); else router.refresh();
  });

  return (
    <form action={submit} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <div>
          <label className="label" htmlFor="name">Place name</label>
          <input id="name" name="name" required defaultValue={place?.name} className="field font-serif text-xl" data-testid="place-name" />
        </div>
        <PinMap communitySlug={community.slug} center={[community.center_lng, community.center_lat]} zoom={community.default_zoom} lat={lat} lng={lng}
          onChange={(a, b, src, addr) => { setLat(a); setLng(b); if (src) setCoordSrc(src); if (addr && !address) setAddress(addr); }} />
        <input type="hidden" name="lat" value={lat ?? ''} /><input type="hidden" name="lng" value={lng ?? ''} /><input type="hidden" name="coord_source" value={coordSrc} />
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div><label className="label" htmlFor="address">Address</label><input id="address" name="address" className="field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="45 Center Street" /></div>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="show_address" defaultChecked={place ? place.show_address : true} /> Show publicly</label>
        </div>
        <p className="-mt-3 text-xs text-muted">Turn off for private homes.</p>
        <div>
          <label className="label" htmlFor="summary">Short introduction (shown on the map)</label>
          <textarea id="summary" name="summary" rows={3} defaultValue={place?.summary || ''} className="field font-serif text-base" maxLength={600} data-testid="place-summary" />
        </div>
        <MarkdownField name="body" defaultValue={place?.body} communityId={community.id} label="Full story (optional)" rows={12} />
        <TagsField value={place?.tags || []} suggestions={tagSuggestions} />
        <GalleryField communityId={community.id} value={place?.gallery || []} />
        <VideoField communityId={community.id} value={place?.videos || []} />
        <div>
          <label className="label" htmlFor="sources">Sources, one per line (Label | https://link)</label>
          <textarea id="sources" name="sources" rows={3} defaultValue={sourcesToText(place?.sources)} className="field text-sm" placeholder="Fairhaven Historical Commission survey | https://…" />
        </div>
      </div>

      <aside className="space-y-5">
        <div className="rounded-xl border border-line bg-paper p-4">
          <PublishFields status={place?.status || 'draft'} publishedAt={place?.published_at || null} />
          <button className="btn-primary mt-4 w-full" disabled={pending} data-testid="save">{pending ? 'Saving…' : 'Save'}</button>
          {msg && <p role="status" className={`mt-2 text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`}>{msg.text}</p>}
          {place?.status === 'published' && <Link href={`/${community.slug}/places/${place.slug}`} target="_blank" className="mt-2 block text-center text-sm text-harbor hover:underline">View live page ↗</Link>}
        </div>
        <div className="space-y-4 rounded-xl border border-line bg-paper p-4">
          <div>
            <label className="label" htmlFor="category_id">Category</label>
            <select id="category_id" name="category_id" defaultValue={place?.category_id || ''} className="field" data-testid="place-category">
              <option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Link href={`/studio/${community.slug}/categories`} className="mt-1 block text-xs text-harbor hover:underline">Add a category</Link>
          </div>
          <div>
            <label className="label" htmlFor="neighborhood_id">Neighborhood</label>
            <select id="neighborhood_id" name="neighborhood_id" defaultValue={place?.neighborhood_id || ''} className="field">
              <option value="">None</option>{neighborhoods.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}
            </select>
          </div>
          <div><label className="label" htmlFor="author_name">Author</label><input id="author_name" name="author_name" defaultValue={place?.author_name || community.curator_name || ''} className="field" /></div>
          <div><label className="label" htmlFor="slug">Web address</label><div className="flex items-center text-xs text-muted">/{community.slug}/places/<input id="slug" name="slug" defaultValue={place?.slug || ''} placeholder="auto" className="field ml-1 py-1 text-xs" /></div></div>
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
          <PhotoField communityId={community.id} name="featured_image_url" value={photo} onChange={setPhoto} />
          <div><label className="label" htmlFor="image_credit">Photo credit</label><input id="image_credit" name="image_credit" defaultValue={place?.image_credit || ''} className="field" placeholder="Photo: Howe Allen" /></div>
        </div>
        {place && (
          <button type="button" className="w-full text-sm text-muted hover:text-brick" onClick={() => { if (confirm(`Delete “${place.name}”? This can’t be undone.`)) start(async () => { const r = await deleteItem(community.slug, 'places', place.id); if (r.ok) router.replace(`/studio/${community.slug}`); else setMsg({ ok: false, text: r.error }); }); }}>Delete this place</button>
        )}
      </aside>
    </form>
  );
}
