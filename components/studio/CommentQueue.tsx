'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteItem, moderateComment, replyComment } from '@/app/studio/actions';
import { formatDate } from '@/lib/text';

type Item = {
  id: string; author_name: string; body: string | null; created_at: string; status: string; kind: string; rating: number | null;
  is_author: boolean; reply: string | null; reply_name: string | null; on: { label: string; type: string; href: string } | null;
};

const stars = (n: number) => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(n);

export function CommentQueue({ community, items, show }: { community: string; items: Item[]; show: string }) {
  if (!items.length) return <p className="rounded-xl border border-line bg-paper p-6 text-sm text-muted" data-testid="queue-empty">{show === 'pending' ? 'Nothing waiting for review.' : `No ${show} posts.`}</p>;
  return <ul className="space-y-3">{items.map((c) => <Row key={c.id} c={c} community={community} />)}</ul>;
}

function Row({ c, community }: { c: Item; community: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(c.reply || '');
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setErr(null); const r = await fn(); if (!r.ok) setErr(r.error || 'Something went wrong.'); else setOpen(false); router.refresh();
  });
  const label = c.kind === 'question' ? 'Question' : c.rating && !c.body ? 'Rating' : c.rating ? 'Comment + rating' : 'Comment';
  return (
    <li className="rounded-xl border border-line bg-paper p-4" data-testid="queue-item">
      <p className="text-sm">
        <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[11px] uppercase tracking-wide ${c.kind === 'question' ? 'bg-sand text-ink' : 'bg-[#EEF3F6] text-harbor'}`} data-testid="queue-kind">{label}</span>
        <span className="font-semibold">{c.author_name}</span>{c.is_author && <span className="ml-1 text-xs text-harbor">(author)</span>}
        <span className="text-muted"> · {formatDate(c.created_at)}{c.on ? <> · on {c.on.type} <a href={c.on.href} target="_blank" className="text-harbor hover:underline">{c.on.label}</a></> : null}</span>
      </p>
      {c.rating ? <p className="mt-1 text-[#B8862B]" aria-label={`${c.rating} of 5 stars`} data-testid="queue-rating">{stars(c.rating)}</p> : null}
      {c.body && <p className="mt-1 whitespace-pre-line">{c.body}</p>}
      {c.reply && !open && <p className="mt-2 border-l-2 border-harbor pl-3 text-sm"><span className="text-xs text-harbor">Your public {c.kind === 'question' ? 'answer' : 'reply'} ({c.reply_name}):</span><br />{c.reply}</p>}
      {open && (
        <div className="mt-3 space-y-2">
          <label className="label" htmlFor={`r-${c.id}`}>{c.kind === 'question' ? 'Public answer' : 'Public reply'}</label>
          <textarea id={`r-${c.id}`} className="field" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} data-testid="reply-text" />
          <div className="flex flex-wrap gap-2 text-sm">
            <button disabled={pending || !text.trim()} className="btn-primary" onClick={() => act(() => replyComment(community, c.id, text, true))} data-testid="reply-approve">{c.status === 'approved' ? 'Save answer' : 'Approve and answer'}</button>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      )}
      {!open && (
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {c.status !== 'approved' && <button disabled={pending} className="btn-primary" onClick={() => act(() => moderateComment(community, c.id, 'approved'))} data-testid="approve">Approve</button>}
          <button disabled={pending} className="btn-ghost" onClick={() => setOpen(true)} data-testid="reply-open">{c.reply ? 'Edit answer' : c.kind === 'question' ? 'Answer' : 'Reply'}</button>
          {c.status !== 'rejected' && <button disabled={pending} className="btn-ghost" onClick={() => act(() => moderateComment(community, c.id, 'rejected'))} data-testid="reject">{c.status === 'approved' ? 'Hide' : 'Reject'}</button>}
          <button disabled={pending} className="text-muted hover:text-brick" onClick={() => { if (confirm('Delete this post permanently?')) act(() => deleteItem(community, 'comments', c.id)); }}>Delete</button>
        </div>
      )}
      {err && <p className="mt-2 text-sm text-brick">{err}</p>}
    </li>
  );
}
