'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { postComment } from '@/app/actions';
import { formatDate } from '@/lib/text';

type C = { id: string; author_name: string; body: string; created_at: string };

export function Comments({ target, comments, curator }: { target: { place_id?: string; story_id?: string }; comments: C[]; curator?: string | null }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [t0, setT0] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => setT0(Date.now()), []);
  return (
    <section className="mt-12 border-t border-line pt-8" id="comments" data-testid="comments">
      <h2 className="font-serif text-2xl">Comments{comments.length ? ` (${comments.length})` : ''}</h2>
      {comments.length > 0 ? (
        <ul className="mt-4 space-y-4">{comments.map((c) => (
          <li key={c.id} className="rounded-lg border border-line bg-paper p-4" data-testid="comment">
            <p className="text-sm"><span className="font-semibold text-ink">{c.author_name}</span> <span className="text-muted">· {formatDate(c.created_at)}</span></p>
            <p className="mt-1 whitespace-pre-line text-ink/90">{c.body}</p>
          </li>
        ))}</ul>
      ) : <p className="mt-2 text-sm text-muted">Know something about this? Share a memory or a correction.</p>}
      <form ref={form} className="mt-6 space-y-3" action={(f) => start(async () => {
        setMsg(null);
        const r = await postComment(target, f);
        if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
        form.current?.reset(); setT0(Date.now());
        setMsg({ ok: true, text: `Thanks. Your comment will appear once ${curator || 'the curator'} has reviewed it.` });
      })}>
        <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
          <div><label className="label" htmlFor="c-name">Your name</label><input id="c-name" name="author_name" required maxLength={60} className="field" data-testid="comment-name" /></div>
          <div><label className="label" htmlFor="c-body">Comment</label><textarea id="c-body" name="body" required minLength={2} maxLength={2000} rows={3} className="field" data-testid="comment-body" /></div>
        </div>
        <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
        <input type="hidden" name="t" value={t0} />
        <div className="flex items-center gap-3">
          <button className="btn-primary" disabled={pending} data-testid="comment-submit">{pending ? 'Sending…' : 'Post comment'}</button>
          <span className="text-xs text-muted">Comments are reviewed before they appear.</span>
        </div>
        {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`} data-testid="comment-status">{msg.text}</p>}
      </form>
    </section>
  );
}
