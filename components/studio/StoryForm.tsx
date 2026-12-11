'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteItem, saveStory } from '@/app/studio/actions';
import type { Community, Story } from '@/lib/types';
import { sourcesToText } from '@/lib/text';
import { MarkdownField } from './MarkdownField';
import { PhotoField } from './PhotoField';
import { PublishFields } from './PublishFields';
import { TagsField } from './TagsField';
import { GalleryField } from './GalleryField';
import { VideoField } from './VideoField';

export function StoryForm({ community, story, places, tagSuggestions = [] }: { community: Community; story: Story | null; places: { id: string; name: string }[]; tagSuggestions?: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [photo, setPhoto] = useState(story?.featured_image_url || '');
  const linked = new Set((story?.story_places || []).map((x) => x.place_id));

  const submit = (f: FormData) => start(async () => {
    setMsg(null);
    const r = await saveStory(community.slug, story?.id || null, f);
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    setMsg({ ok: true, text: 'Saved.' });
    if (!story) router.replace(`/studio/${community.slug}/stories/${r.id}?saved=1`); else router.refresh();
  });

  return (
    <form action={submit} className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        <input name="title" required defaultValue={story?.title} placeholder="Title" aria-label="Title" className="w-full border-0 border-b border-line bg-transparent pb-2 font-serif text-4xl outline-none focus:border-harbor" data-testid="story-title" />
        <input name="subtitle" defaultValue={story?.subtitle || ''} placeholder="Subtitle" aria-label="Subtitle" className="w-full border-0 bg-transparent font-serif text-xl italic text-muted outline-none" />
        <div><label className="label" htmlFor="summary">Short summary</label><textarea id="summary" name="summary" rows={2} defaultValue={story?.summary || ''} className="field" maxLength={400} /></div>
        <MarkdownField name="body" defaultValue={story?.body} communityId={community.id} rows={22} />
        <TagsField value={story?.tags || []} suggestions={tagSuggestions} />
        <GalleryField communityId={community.id} value={story?.gallery || []} />
        <VideoField communityId={community.id} value={story?.videos || []} />
        <div><label className="label" htmlFor="sources">Sources and citations, one per line (Label | https://link)</label><textarea id="sources" name="sources" rows={4} defaultValue={sourcesToText(story?.sources)} className="field text-sm" /></div>
      </div>
      <aside className="space-y-5">
        <div className="rounded-xl border border-line bg-paper p-4">
          <PublishFields status={story?.status || 'draft'} publishedAt={story?.published_at || null} />
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={story?.is_featured} /> Feature on the town page</label>
          <button className="btn-primary mt-4 w-full" disabled={pending} data-testid="save">{pending ? 'Saving…' : 'Save'}</button>
          {msg && <p role="status" className={`mt-2 text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`}>{msg.text}</p>}
          {story?.status === 'published' && <Link href={`/${community.slug}/stories/${story.slug}`} target="_blank" className="mt-2 block text-center text-sm text-harbor hover:underline">View live story ↗</Link>}
        </div>
        <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
          <PhotoField communityId={community.id} name="featured_image_url" value={photo} onChange={setPhoto} />
          <div><label className="label" htmlFor="image_credit">Photo credit</label><input id="image_credit" name="image_credit" defaultValue={story?.image_credit || ''} className="field" /></div>
        </div>
        <div className="space-y-4 rounded-xl border border-line bg-paper p-4">
          <div><label className="label" htmlFor="author_name">Author</label><input id="author_name" name="author_name" defaultValue={story?.author_name || community.curator_name || ''} className="field" /></div>
          <div><label className="label" htmlFor="historical_dates">Historical dates</label><input id="historical_dates" name="historical_dates" defaultValue={story?.historical_dates || ''} placeholder="1892–1906" className="field" /></div>
          <div>
            <span className="label">Places in this story</span>
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-line bg-white p-2 text-sm">
              {places.map((p) => <label key={p.id} className="flex items-center gap-2"><input type="checkbox" name="place_ids" value={p.id} defaultChecked={linked.has(p.id)} />{p.name}</label>)}
            </div>
          </div>
          <div><label className="label" htmlFor="slug">Web address</label><div className="flex items-center text-xs text-muted">/stories/<input id="slug" name="slug" defaultValue={story?.slug || ''} placeholder="auto" className="field ml-1 py-1 text-xs" /></div></div>
        </div>
        <details className="rounded-xl border border-line bg-paper p-4">
          <summary className="cursor-pointer text-sm font-semibold">Search and sharing</summary>
          <div className="mt-3 space-y-3">
            <div><label className="label" htmlFor="seo_title">Search title</label><input id="seo_title" name="seo_title" defaultValue={story?.seo_title || ''} className="field" /></div>
            <div><label className="label" htmlFor="seo_description">Search description</label><textarea id="seo_description" name="seo_description" rows={3} defaultValue={story?.seo_description || ''} className="field" maxLength={180} /></div>
          </div>
        </details>
        {story && <button type="button" className="w-full text-sm text-muted hover:text-brick" onClick={() => { if (confirm(`Delete “${story.title}”? This can’t be undone.`)) start(async () => { const r = await deleteItem(community.slug, 'stories', story.id); if (r.ok) router.replace(`/studio/${community.slug}`); else setMsg({ ok: false, text: r.error }); }); }}>Delete this story</button>}
      </aside>
    </form>
  );
}
