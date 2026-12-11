'use client';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { deleteItem, moderateComment } from '@/app/studio/actions';
import { formatDate } from '@/lib/text';

type Item = { id: string; author_name: string; body: string; created_at: string; status: string; on: { label: string; href: string } | null };

export function CommentQueue({ community, items, show }: { community: string; items: Item[]; show: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => {
    setErr(null); const r = await fn(); if (!r.ok) setErr(r.error || 'Something went wrong.'); router.refresh();
  });
  if (!items.length) return <p className="rounded-xl border border-line bg-paper p-6 text-sm text-muted" data-testid="queue-empty">{show === 'pending' ? 'No comments waiting for review.' : `No ${show} comments.`}</p>;
  return (
    <>
      {err && <p className="mb-3 text-sm text-brick">{err}</p>}
      <ul className="space-y-3">{items.map((c) => (
        <li key={c.id} className="rounded-xl border border-line bg-paper p-4" data-testid="queue-item">
          <p className="text-sm"><span className="font-semibold">{c.author_name}</span> <span className="text-muted">· {formatDate(c.created_at)}{c.on ? <> · on <a href={c.on.href} target="_blank" className="text-harbor hover:underline">{c.on.label}</a></> : null}</span></p>
          <p className="mt-1 whitespace-pre-line">{c.body}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            {c.status !== 'approved' && <button disabled={pending} className="btn-primary" onClick={() => act(() => moderateComment(community, c.id, 'approved'))} data-testid="approve">Approve</button>}
            {c.status !== 'rejected' && <button disabled={pending} className="btn-ghost" onClick={() => act(() => moderateComment(community, c.id, 'rejected'))} data-testid="reject">{c.status === 'approved' ? 'Hide' : 'Reject'}</button>}
            <button disabled={pending} className="text-muted hover:text-brick" onClick={() => { if (confirm('Delete this comment permanently?')) act(() => deleteItem(community, 'comments', c.id)); }}>Delete</button>
          </div>
        </li>
      ))}</ul>
    </>
  );
}
