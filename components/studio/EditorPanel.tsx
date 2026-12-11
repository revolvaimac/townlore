'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteEntity, discardDraft, publish, revertTo, saveDraft, unpublish } from '@/app/studio/publish';
import type { Kind } from '@/lib/content';

export type EditorState = {
  kind: Kind; community: string; id: string | null; isLive: boolean; liveUrl: string | null;
  publishedAt: string | null; publishedBy: string | null;
  draftAt: string | null; draftBy: string | null;
  revisions: { id: string; action: string; at: string; by: string | null }[];
  canPublish: boolean; noun: string;
};

const when = (iso: string | null) => iso ? new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' }) : '';

/** Wraps an editor form: Save draft → Preview → Publish, Unpublish, Discard, revision history and restore. */
export function EditorForm({ state, children, className }: { state: EditorState; children: React.ReactNode; className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { kind, community, id } = state;
  const studioPath = `/studio/${community}/${kind === 'place' ? 'places' : kind === 'story' ? 'stories' : 'neighborhoods'}`;

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const intent = ((e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value || 'save';
    const fd = new FormData(e.currentTarget);
    const win = intent === 'preview' ? window.open('about:blank', '_blank') : null;
    start(async () => {
      setMsg(null);
      const r = await saveDraft(kind, community, id, fd);
      if (!r.ok) { win?.close(); setMsg({ ok: false, text: r.error }); return; }
      const newId = r.id!;
      if (intent === 'publish') {
        const p = await publish(kind, community, newId);
        if (!p.ok) { setMsg({ ok: false, text: `Draft saved, but not published: ${p.error}` }); }
        else setMsg({ ok: true, text: 'Published. The public page now shows this version.' });
      } else if (intent === 'preview') {
        if (win) win.location.href = `/studio/${community}/preview/${kind}/${newId}`;
        setMsg({ ok: true, text: 'Draft saved. The preview opened in a new tab.' });
      } else setMsg({ ok: true, text: state.isLive ? 'Draft saved. The live version is unchanged until you publish.' : 'Draft saved.' });
      if (!id) router.replace(kind === 'neighborhood' ? `${studioPath}?id=${newId}` : `${studioPath}/${newId}?saved=1`); else router.refresh();
    });
  };

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okText: string, after?: () => void) => start(async () => {
    setMsg(null); const r = await fn();
    setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error || 'Something went wrong.' });
    if (r.ok) { after?.(); router.refresh(); }
  });

  return (
    <form onSubmit={onSubmit} className={className} data-testid="editor-form">
      {children}
      <div className="sticky bottom-0 z-30 -mx-4 mt-8 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur lg:static lg:mx-0 lg:rounded-xl lg:border lg:p-4" data-testid="publish-bar">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${state.isLive ? 'bg-[#E3EEDD] text-[#355A2F]' : 'bg-sand text-muted'}`} data-testid="live-state">{state.isLive ? 'Live' : 'Not published'}</span>
          {state.draftAt && <span className="rounded-full bg-[#FBEBD5] px-2.5 py-1 text-xs font-semibold text-[#7A4B12]" data-testid="draft-state">Unpublished changes</span>}
          <div className="ml-auto flex flex-wrap gap-2">
            <button name="intent" value="save" className="btn-ghost" disabled={pending} data-testid="save-draft">{pending ? 'Working…' : 'Save draft'}</button>
            <button name="intent" value="preview" className="btn-ghost" disabled={pending} data-testid="preview">Preview</button>
            {state.canPublish && <button name="intent" value="publish" className="btn-primary" disabled={pending} data-testid="publish">{state.isLive ? 'Publish changes' : 'Publish'}</button>}
          </div>
        </div>
        <p className="mt-2 text-xs text-muted" data-testid="audit">
          {state.isLive ? `Live version published ${when(state.publishedAt)}${state.publishedBy ? ` by ${state.publishedBy}` : ''}.` : `This ${state.noun} is not public.`}
          {state.draftAt ? ` Draft saved ${when(state.draftAt)}${state.draftBy ? ` by ${state.draftBy}` : ''}.` : ''}
        </p>
        {msg && <p role="status" className={`mt-1 text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`} data-testid="editor-status">{msg.text}</p>}
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {state.isLive && state.liveUrl && <a href={state.liveUrl} target="_blank" className="text-harbor hover:underline">View live ↗</a>}
          {id && state.draftAt && <button type="button" className="text-muted hover:text-brick" disabled={pending} onClick={() => { if (confirm('Discard the unpublished changes? The live version stays as it is.')) run(() => discardDraft(kind, community, id), 'Changes discarded.'); }} data-testid="discard">Discard changes</button>}
          {id && state.isLive && state.canPublish && <button type="button" className="text-muted hover:text-brick" disabled={pending} onClick={() => { if (confirm(`Unpublish this ${state.noun}? Visitors will no longer see it. You can publish it again later.`)) run(() => unpublish(kind, community, id), 'Unpublished. It is hidden from visitors.'); }} data-testid="unpublish">Unpublish</button>}
          {id && !state.isLive && <button type="button" className="text-muted hover:text-brick" disabled={pending} onClick={() => { if (confirm(`Delete this ${state.noun} permanently? This can’t be undone.`)) run(() => deleteEntity(kind, community, id), 'Deleted.', () => router.replace(`/studio/${community}`)); }}>Delete</button>}
        </div>
        {state.revisions.length > 0 && (
          <details className="mt-3 text-sm" data-testid="history">
            <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-muted">Revision history ({state.revisions.length})</summary>
            <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto">{state.revisions.map((r, i) => (
              <li key={r.id} className="flex items-center gap-2 text-xs">
                <span className="w-20 capitalize text-ink">{r.action === 'revert' ? 'Restored' : r.action === 'publish' ? 'Published' : 'Unpublished'}</span>
                <span className="flex-1 text-muted">{when(r.at)}{r.by ? ` · ${r.by}` : ''}</span>
                {r.action !== 'unpublish' && !(i === 0 && state.isLive) && state.canPublish && id &&
                  <button type="button" className="text-harbor hover:underline" disabled={pending} data-testid="restore"
                    onClick={() => { if (confirm('Make this version live again? Your unpublished draft, if any, is kept.')) run(() => revertTo(kind, community, id, r.id), 'That version is live again.'); }}>Restore</button>}
              </li>
            ))}</ul>
          </details>
        )}
      </div>
    </form>
  );
}
