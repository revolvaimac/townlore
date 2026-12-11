'use client';
import { useState } from 'react';

export const normalizeTag = (s: string) => s.toLowerCase().replace(/^#+/, '').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 40);

export function TagsField({ value, suggestions = [] }: { value: string[]; suggestions?: string[] }) {
  const [tags, setTags] = useState<string[]>(value || []);
  const [draft, setDraft] = useState('');
  const add = (raw: string) => {
    const next = raw.split(',').map(normalizeTag).filter(Boolean);
    if (next.length) setTags((t) => Array.from(new Set([...t, ...next])).slice(0, 15));
    setDraft('');
  };
  return (
    <div data-testid="tags-field">
      <label className="label" htmlFor="tag-input">Tags</label>
      {tags.map((t) => <input key={t} type="hidden" name="tags" value={t} />)}
      <div className="flex flex-wrap items-center gap-1.5 rounded-md border border-line bg-white p-2">
        {tags.map((t) => (
          <span key={t} className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-0.5 text-xs">#{t}
            <button type="button" aria-label={`Remove tag ${t}`} className="text-muted hover:text-brick" onClick={() => setTags(tags.filter((x) => x !== t))}>×</button></span>
        ))}
        <input id="tag-input" list="tag-suggestions" value={draft} onChange={(e) => setDraft(e.target.value)} data-testid="tag-input"
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(draft); } else if (e.key === 'Backspace' && !draft && tags.length) setTags(tags.slice(0, -1)); }}
          onBlur={() => draft && add(draft)} placeholder={tags.length ? '' : 'whaling, rogers-family, architecture'} className="min-w-[8rem] flex-1 border-0 p-1 text-sm outline-none" />
        <datalist id="tag-suggestions">{suggestions.filter((s) => !tags.includes(s)).map((s) => <option key={s} value={s} />)}</datalist>
      </div>
      <p className="mt-1 text-xs text-muted">Press Enter or comma after each tag. Visitors can tap a tag to find related places.</p>
    </div>
  );
}
