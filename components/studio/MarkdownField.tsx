'use client';
import { marked } from 'marked';
import { useRef, useState } from 'react';
import { uploadImage } from './PhotoField';

export function MarkdownField({ name, defaultValue, communityId, rows = 16, label = 'Story' }: { name: string; defaultValue?: string | null; communityId: string; rows?: number; label?: string }) {
  const [value, setValue] = useState(defaultValue || '');
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const ta = useRef<HTMLTextAreaElement>(null);
  const insert = (text: string) => {
    const el = ta.current; const start = el?.selectionStart ?? value.length; const end = el?.selectionEnd ?? value.length;
    setValue(value.slice(0, start) + text + value.slice(end));
  };
  const wrap = (pre: string, post = pre) => {
    const el = ta.current; if (!el) return;
    const { selectionStart: a, selectionEnd: b } = el;
    setValue(value.slice(0, a) + pre + (value.slice(a, b) || 'text') + post + value.slice(b));
  };
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="label mb-0">{label}</span>
        <div className="flex gap-1 text-xs">
          <button type="button" className="btn-ghost px-2 py-1" onClick={() => insert('\n\n## Heading\n\n')}>H2</button>
          <button type="button" className="btn-ghost px-2 py-1 font-bold" onClick={() => wrap('**')}>B</button>
          <button type="button" className="btn-ghost px-2 py-1 italic" onClick={() => wrap('*')}>I</button>
          <button type="button" className="btn-ghost px-2 py-1" onClick={() => insert('\n\n> A quotation\n\n')}>Quote</button>
          <button type="button" className="btn-ghost px-2 py-1" onClick={() => insert('\n\n- First\n- Second\n\n')}>List</button>
          <label className="btn-ghost cursor-pointer px-2 py-1">{busy ? 'Uploading…' : 'Photo'}
            <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0]; if (!f) return; setBusy(true);
              try { const url = await uploadImage(communityId, f); insert(`\n\n![Describe the photo](${url})\n*Caption. Photo: credit*\n\n`); } catch (x) { alert((x as Error).message); } finally { setBusy(false); }
            }} />
          </label>
          <button type="button" className="btn-ghost px-2 py-1" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? 'Edit' : 'Preview'}</button>
        </div>
      </div>
      <input type="hidden" name={name} value={value} />
      {preview ? (
        <div className="prose-tl min-h-[200px] rounded-md border border-line bg-white p-4" dangerouslySetInnerHTML={{ __html: marked.parse(value || '*Nothing yet*', { async: false }) as string }} />
      ) : (
        <textarea ref={ta} rows={rows} className="field font-serif text-base leading-relaxed" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Write in plain paragraphs. Use the buttons for headings, quotes and photos. Paste a YouTube embed link on its own line to include a video." data-testid="body-input" />
      )}
    </div>
  );
}
