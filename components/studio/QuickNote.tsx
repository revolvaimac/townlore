'use client';
import { useRef, useState, useTransition } from 'react';
import { addNote, deleteItem } from '@/app/studio/actions';

export function QuickNote({ community, notes }: { community: string; notes: { id: string; body: string; created_at: string }[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div>
      <form ref={ref} action={(f) => start(async () => { const r = await addNote(community, f); if (r.ok) { ref.current?.reset(); setErr(null); } else setErr(r.error); })} className="flex gap-2">
        <input name="body" className="field" placeholder="Jot an idea, a lead or a memory to follow up…" aria-label="New note" data-testid="note-input" />
        <button className="btn-ghost shrink-0" disabled={pending}>Add note</button>
      </form>
      {err && <p className="mt-1 text-sm text-brick">{err}</p>}
      <ul className="mt-3 space-y-2">{notes.map((n) => (
        <li key={n.id} className="flex items-start justify-between gap-3 rounded-md border border-line bg-white px-3 py-2 text-sm" data-testid="note">
          <span>{n.body}<span className="ml-2 text-xs text-muted">{new Date(n.created_at).toLocaleDateString('en-US', { timeZone: 'America/New_York' })}</span></span>
          <button onClick={() => start(async () => { await deleteItem(community, 'notes', n.id); })} className="text-xs text-muted hover:text-brick">Remove</button>
        </li>
      ))}</ul>
    </div>
  );
}
