'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Category, Community, Neighborhood, Place } from '@/lib/types';
import { VISIT_TAGS } from '@/lib/content';
import { sourcesToText } from '@/lib/text';
import { EditorForm, type EditorState } from './EditorPanel';
import { MarkdownField } from './MarkdownField';
import { PhotoField } from './PhotoField';
import { PinMap } from './PinMap';
import { TagsField } from './TagsField';
import { GalleryField } from './GalleryField';
import { VideoField } from './VideoField';

const fmt = (n: number | null) => (n == null ? '' : String(+n.toFixed(6)));

export function PlaceForm({ community, categories, neighborhoods, place, state, tagSuggestions = [] }:
  { community: Community; categories: Category[]; neighborhoods: Neighborhood[]; place: Place | null; state: EditorState; tagSuggestions?: string[] }) {
  const [lat, setLat] = useState<number | null>(place?.lat ?? null);
  const [lng, setLng] = useState<number | null>(place?.lng ?? null);
  const [coordText, setCoordText] = useState(place?.lat != null ? `${fmt(place.lat)}, ${fmt(place.lng)}` : '');
  const [coordErr, setCoordErr] = useState<string | null>(null);
  const [coordSrc, setCoordSrc] = useState(place?.coord_source || '');
  const [address, setAddress] = useState(place?.address || '');
  const [photo, setPhoto] = useState(place?.featured_image_url || '');
  const [pinKey, setPinKey] = useState(0);
  const extraCats = new Set(place?.extra_category_ids || []);
  const extraAreas = new Set(place?.extra_area_ids || []);
  const vt = new Set(place?.visit_tags || []);

  const applyCoords = () => {
    const m = coordText.trim().match(/^(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/);
    if (!coordText.trim()) { setLat(null); setLng(null); setCoordErr(null); setPinKey((k) => k + 1); return; }
    if (!m) { setCoordErr('Enter latitude, longitude, for example 41.6357, -70.9034'); return; }
    const a = +m[1], b = +m[2];
    if (Math.abs(a) > 90 || Math.abs(b) > 180) { setCoordErr('Those coordinates are out of range.'); return; }
    setCoordErr(null); setLat(a); setLng(b); setCoordSrc('Coordinates entered by editor'); setPinKey((k) => k + 1);
  };

  return (
    <EditorForm state={state} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <div>
          <label className="label" htmlFor="name">Place name</label>
          <input id="name" name="name" required defaultValue={place?.name} className="field font-serif text-xl" data-testid="place-name" />
        </div>
        <PinMap key={pinKey} communitySlug={community.slug} center={[community.center_lng, community.center_lat]} zoom={community.default_zoom} lat={lat} lng={lng}
          onChange={(a, b, src, addr) => { setLat(a); setLng(b); setCoordText(a != null ? `${fmt(a)}, ${fmt(b)}` : ''); if (src) setCoordSrc(src); if (addr && !address) setAddress(addr); }} />
        <div>
          <label className="label" htmlFor="coords">Or type coordinates (latitude, longitude)</label>
          <div className="flex gap-2">
            <input id="coords" value={coordText} onChange={(e) => setCoordText(e.target.value)} onBlur={applyCoords} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCoords(); } }} className="field font-mono text-xs" placeholder="41.6357, -70.9034" data-testid="coords" />
            <button type="button" className="btn-ghost shrink-0" onClick={applyCoords}>Set pin</button>
          </div>
          {coordErr && <p className="mt-1 text-sm text-brick">{coordErr}</p>}
        </div>
        <input type="hidden" name="lat" value={lat ?? ''} /><input type="hidden" name="lng" value={lng ?? ''} /><input type="hidden" name="coord_source" value={coordSrc} />
        <div><label className="label" htmlFor="coord_source_view">Where the pin comes from</label><input id="coord_source_view" value={coordSrc} onChange={(e) => setCoordSrc(e.target.value)} className="field text-xs" placeholder="e.g. NRHP nomination; checked on site by Howe" /></div>
        <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
          <div><label className="label" htmlFor="address">Address</label><input id="address" name="address" className="field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="45 Center Street" /></div>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="show_address" defaultChecked={place ? place.show_address : true} /> Show publicly</label>
        </div>
        <div>
          <label className="label" htmlFor="why_stop">Why stop here (one sentence on the place card)</label>
          <input id="why_stop" name="why_stop" defaultValue={place?.why_stop || ''} maxLength={200} className="field font-serif text-base" data-testid="why-stop" placeholder="See the library built in memory of Millicent Rogers." />
        </div>
        <div>
          <label className="label" htmlFor="summary">Short introduction</label>
          <textarea id="summary" name="summary" rows={3} defaultValue={place?.summary || ''} className="field font-serif text-base" maxLength={600} data-testid="place-summary" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="visit_details">Visit details (hours, parking, fees)</label><textarea id="visit_details" name="visit_details" rows={3} defaultValue={place?.visit_details || ''} className="field text-sm" placeholder="Confirm with the operator before publishing." /></div>
          <div><label className="label" htmlFor="access_note">Visiting limitation (shown beside Directions)</label><textarea id="access_note" name="access_note" rows={3} defaultValue={place?.access_note || ''} className="field text-sm" placeholder="Exterior only. The building is not open to visitors." data-testid="access-note" /></div>
        </div>
        <details className="rounded-lg border border-line bg-paper p-3" open={!!place?.access_lat}>
          <summary className="cursor-pointer text-sm font-semibold">Public access point for directions (trails, beaches)</summary>
          <p className="mt-1 text-xs text-muted">If set, Directions goes here instead of the pin. Use a verified public entrance.</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <input name="access_lat" defaultValue={fmt(place?.access_lat ?? null)} placeholder="Latitude" className="field font-mono text-xs" />
            <input name="access_lng" defaultValue={fmt(place?.access_lng ?? null)} placeholder="Longitude" className="field font-mono text-xs" />
            <input name="access_source" defaultValue={place?.access_source || ''} placeholder="Source" className="field text-xs" />
          </div>
        </details>
        <div><label className="label" htmlFor="website_url">Official website</label><input id="website_url" name="website_url" type="url" defaultValue={place?.website_url || ''} className="field" placeholder="https://" /></div>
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
        <div className="space-y-4 rounded-xl border border-line bg-paper p-4">
          <div>
            <label className="label" htmlFor="category_id">Main category (sets the map icon)</label>
            <select id="category_id" name="category_id" defaultValue={place?.category_id || ''} className="field" data-testid="place-category">
              <option value="">Choose…</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <fieldset>
            <legend className="label">Also show under</legend>
            <div className="max-h-36 space-y-1 overflow-y-auto text-sm">{categories.map((c) => <label key={c.id} className="flex items-center gap-2"><input type="checkbox" name="extra_category_ids" value={c.id} defaultChecked={extraCats.has(c.id)} />{c.name}</label>)}</div>
            <Link href={`/studio/${community.slug}/categories`} className="mt-1 block text-xs text-harbor hover:underline">Manage categories</Link>
          </fieldset>
        </div>
        <div className="space-y-4 rounded-xl border border-line bg-paper p-4">
          <div>
            <label className="label" htmlFor="neighborhood_id">Primary area</label>
            <select id="neighborhood_id" name="neighborhood_id" defaultValue={place?.neighborhood_id || ''} className="field" data-testid="place-area">
              <option value="">None</option>{neighborhoods.map((n) => <option key={n.id} value={n.id}>{n.name}{n.approval_status !== 'published' ? ' (planned)' : ''}</option>)}
            </select>
          </div>
          <fieldset>
            <legend className="label">Additional areas</legend>
            <div className="max-h-36 space-y-1 overflow-y-auto text-sm">{neighborhoods.map((n) => <label key={n.id} className="flex items-center gap-2"><input type="checkbox" name="extra_area_ids" value={n.id} defaultChecked={extraAreas.has(n.id)} />{n.name}</label>)}</div>
          </fieldset>
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
          <fieldset>
            <legend className="label">Visit tags (only where you can vouch for them)</legend>
            <div className="grid grid-cols-2 gap-1 text-sm">{VISIT_TAGS.map((t) => <label key={t.id} className="flex items-center gap-2"><input type="checkbox" name="visit_tags" value={t.id} defaultChecked={vt.has(t.id as never)} data-testid={`vt-${t.id}`} />{t.label}</label>)}</div>
          </fieldset>
          <div className="flex items-center gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="is_pick" defaultChecked={place?.is_pick} data-testid="is-pick" />{community.curator_name ? `${community.curator_name.split(' ')[0]}'s pick` : 'Editor’s pick'}</label>
            <label className="flex items-center gap-1 text-xs text-muted">Order <input name="pick_rank" type="number" min={1} max={99} defaultValue={place?.pick_rank ?? ''} className="field w-16 py-1 text-xs" /></label>
          </div>
        </div>
        <div className="space-y-4 rounded-xl border border-line bg-paper p-4">
          <div><label className="label" htmlFor="author_name">Author</label><input id="author_name" name="author_name" defaultValue={place?.author_name || community.curator_name || ''} className="field" /></div>
          <div><label className="label" htmlFor="slug">Web address</label><div className="flex items-center text-xs text-muted">/{community.slug}/places/<input id="slug" name="slug" defaultValue={place?.slug || ''} placeholder="auto" className="field ml-1 py-1 text-xs" /></div>
            {state.isLive && <p className="mt-1 text-[11px] text-muted">Changing this breaks existing links. Leave it as is unless you must.</p>}</div>
        </div>
        <div className="rounded-xl border border-line bg-paper p-4">
          <PhotoField communityId={community.id} name="featured_image_url" value={photo} onChange={setPhoto} alt={place?.featured_image_alt} credit={place?.image_credit} />
        </div>
      </aside>
    </EditorForm>
  );
}
