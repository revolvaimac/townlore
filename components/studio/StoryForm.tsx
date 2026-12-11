'use client';
import { useState } from 'react';
import type { Community, Story } from '@/lib/types';
import { STORY_FORMATS } from '@/lib/content';
import { sourcesToText } from '@/lib/text';
import { EditorForm, type EditorState } from './EditorPanel';
import { MarkdownField } from './MarkdownField';
import { PhotoField } from './PhotoField';
import { TagsField } from './TagsField';
import { GalleryField } from './GalleryField';
import { VideoField } from './VideoField';

type Stop = { place_id: string; note: string };
type Link = { place_id: string; position?: number | null; note?: string | null };

export function StoryForm({ community, story, places, state, tagSuggestions = [] }:
  { community: Community; story: (Story & { place_links?: Link[] }) | null; places: { id: string; name: string; status?: string }[]; state: EditorState; tagSuggestions?: string[] }) {
  const [photo, setPhoto] = useState(story?.featured_image_url || '');
  const [format, setFormat] = useState<string>(story?.format || 'local');
  const initial: Link[] = story?.place_links || (story?.story_places as Link[] | undefined) || [];
  const [stops, setStops] = useState<Stop[]>([...initial].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((l) => ({ place_id: l.place_id, note: l.note || '' })));
  const [adding, setAdding] = useState('');
  const name = (id: string) => places.find((p) => p.id === id)?.name || 'Unknown place';
  const move = (i: number, d: number) => setStops((s) => { const n = [...s]; const j = i + d; if (j < 0 || j >= n.length) return s; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const isTour = format === 'tour';

  return (
    <EditorForm state={state} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <input name="title" required defaultValue={story?.title} placeholder="Title" aria-label="Title" className="w-full border-0 border-b border-line bg-transparent pb-2 font-serif text-4xl outline-none focus:border-harbor" data-testid="story-title" />
        <input name="subtitle" defaultValue={story?.subtitle || ''} placeholder="Subtitle" aria-label="Subtitle" className="w-full border-0 bg-transparent font-serif text-xl italic text-muted outline-none" />
        <div><label className="label" htmlFor="summary">Short summary</label><textarea id="summary" name="summary" rows={2} defaultValue={story?.summary || ''} className="field" maxLength={400} /></div>
        <MarkdownField name="body" defaultValue={story?.body} communityId={community.id} rows={22} />

        <section className="rounded-xl border border-line bg-paper p-4" data-testid="stops">
          <h2 className="font-semibold">{isTour ? 'Tour stops, in walking order' : 'Places in this story'}</h2>
          <p className="mb-3 text-xs text-muted">{isTour ? 'Visitors follow these in order. Add a short note for each stop.' : 'Each place page links back to this story.'}</p>
          <ol className="space-y-2">
            {stops.map((s, i) => (
              <li key={s.place_id} className="rounded-lg border border-line bg-white p-2" data-testid="stop">
                <input type="hidden" name="place_ids" value={s.place_id} />
                <input type="hidden" name={`pos_${s.place_id}`} value={i + 1} />
                <div className="flex items-center gap-2 text-sm">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-harbor text-xs font-bold text-white">{i + 1}</span>
                  <span className="flex-1 font-medium">{name(s.place_id)}</span>
                  <button type="button" className="px-2 text-muted hover:text-ink" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                  <button type="button" className="px-2 text-muted hover:text-ink" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === stops.length - 1}>↓</button>
                  <button type="button" className="px-2 text-muted hover:text-brick" aria-label={`Remove ${name(s.place_id)}`} onClick={() => setStops((x) => x.filter((y) => y.place_id !== s.place_id))}>✕</button>
                </div>
                <input name={`note_${s.place_id}`} value={s.note} onChange={(e) => setStops((x) => x.map((y) => y.place_id === s.place_id ? { ...y, note: e.target.value } : y))} placeholder={isTour ? 'What to look for at this stop' : 'Optional note'} className="field mt-2 py-1 text-xs" />
              </li>
            ))}
          </ol>
          <div className="mt-3 flex gap-2">
            <select value={adding} onChange={(e) => setAdding(e.target.value)} className="field" aria-label="Add a place" data-testid="add-stop">
              <option value="">Add a place…</option>
              {places.filter((p) => !stops.some((s) => s.place_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}{p.status && p.status !== 'published' ? ' (draft)' : ''}</option>)}
            </select>
            <button type="button" className="btn-ghost shrink-0" disabled={!adding} onClick={() => { setStops((s) => [...s, { place_id: adding, note: '' }]); setAdding(''); }} data-testid="add-stop-btn">Add</button>
          </div>
        </section>

        {isTour && (
          <section className="space-y-3 rounded-xl border border-line bg-paper p-4" data-testid="tour-fields">
            <h2 className="font-semibold">Tour details</h2>
            <div><label className="label" htmlFor="start_place_id">Start point</label>
              <select id="start_place_id" name="start_place_id" defaultValue={story?.start_place_id || ''} className="field">
                <option value="">First stop</option>
                {places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="start_note">Start and access notes (parking, restrooms, steps, seasonal limits)</label><textarea id="start_note" name="start_note" rows={3} defaultValue={story?.start_note || ''} className="field" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="distance_text">Distance</label><input id="distance_text" name="distance_text" defaultValue={story?.distance_text || ''} placeholder="e.g. 1.2 miles" className="field" /></div>
              <div><label className="label" htmlFor="duration_text">Time</label><input id="duration_text" name="duration_text" defaultValue={story?.duration_text || ''} placeholder="e.g. about 1 hour" className="field" /></div>
            </div>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="route_confirmed" defaultChecked={!!story?.route_confirmed} className="mt-1" data-testid="route-confirmed" /> I have walked or measured this route. Distance and time are shown to visitors only when this is checked.</label>
          </section>
        )}

        <TagsField value={story?.tags || []} suggestions={tagSuggestions} />
        <GalleryField communityId={community.id} value={story?.gallery || []} />
        <VideoField communityId={community.id} value={story?.videos || []} />
        <div><label className="label" htmlFor="sources">Sources and citations, one per line (Label | https://link)</label><textarea id="sources" name="sources" rows={4} defaultValue={sourcesToText(story?.sources)} className="field text-sm" /></div>
      </div>
      <aside className="space-y-5">
        <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
          <div><label className="label" htmlFor="format">Format</label>
            <select id="format" name="format" value={format} onChange={(e) => setFormat(e.target.value)} className="field" data-testid="story-format">
              {STORY_FORMATS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select></div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={story?.is_featured} /> Lead story in the Town Journal</label>
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
          <PhotoField communityId={community.id} name="featured_image_url" value={photo} onChange={setPhoto} alt={story?.featured_image_alt || ''} credit={story?.image_credit || ''} />
        </div>
        <div className="space-y-4 rounded-xl border border-line bg-paper p-4">
          <div><label className="label" htmlFor="author_name">Byline</label><input id="author_name" name="author_name" defaultValue={story?.author_name || community.curator_name || ''} className="field" /></div>
          <div><label className="label" htmlFor="historical_dates">Historical dates</label><input id="historical_dates" name="historical_dates" defaultValue={story?.historical_dates || ''} placeholder="1892–1906" className="field" /></div>
          <div><label className="label" htmlFor="slug">Web address</label><div className="flex items-center text-xs text-muted">/stories/<input id="slug" name="slug" defaultValue={story?.slug || ''} placeholder="auto" className="field ml-1 py-1 text-xs" /></div></div>
        </div>
        <details className="rounded-xl border border-line bg-paper p-4">
          <summary className="cursor-pointer text-sm font-semibold">Search and sharing</summary>
          <div className="mt-3 space-y-3">
            <div><label className="label" htmlFor="seo_title">Search title</label><input id="seo_title" name="seo_title" defaultValue={story?.seo_title || ''} className="field" /></div>
            <div><label className="label" htmlFor="seo_description">Search description</label><textarea id="seo_description" name="seo_description" rows={3} defaultValue={story?.seo_description || ''} className="field" maxLength={180} /></div>
          </div>
        </details>
      </aside>
    </EditorForm>
  );
}
