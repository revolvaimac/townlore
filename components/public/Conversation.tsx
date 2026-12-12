'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { postComment, replyPublic, setTags, whoAmI } from '@/app/actions';
import type { Post, Target } from '@/lib/data';
import { formatDate } from '@/lib/text';
import { ShareBar } from './ShareBar';

export function Stars({ value, size = 'text-base', label }: { value: number; size?: string; label?: string }) {
  const full = Math.round(value);
  return (
    <span className={`${size} tracking-tight text-[#B8862B]`} role="img" aria-label={label || `${value.toFixed(1)} out of 5 stars`}>
      {'★★★★★'.slice(0, full)}<span className="text-line">{'★★★★★'.slice(full)}</span>
    </span>
  );
}

function StarPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0);
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="Your rating" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={`text-2xl leading-none ${(hover || value) >= n ? 'text-[#B8862B]' : 'text-line'} hover:scale-110`}
          onMouseEnter={() => setHover(n)} onClick={() => onChange(value === n ? 0 : n)} data-testid={`star-${n}`}>★</button>
      ))}
      {value > 0 && <span className="ml-1 text-xs text-muted">{value} of 5</span>}
    </div>
  );
}

type Mode = 'comment' | 'question' | 'rate' | 'share';
export type ShareInfo = { url: string; title: string; text?: string | null; image?: string | null };

const ICONS: Record<Mode, React.ReactElement> = {
  question: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>,
  comment: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 11.5c0 3.6-3.6 6.5-8 6.5-1 0-2-.15-2.9-.43L5 19l1.1-3.1C4.8 14.7 4 13.2 4 11.5 4 7.9 7.6 5 12 5s8 2.9 8 6.5Z" /><circle cx="5.5" cy="21.2" r=".9" fill="currentColor" /></svg>,
  rate: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2 6.4 20.2l1.1-6.3L2.9 9.5l6.3-.9L12 2.8Z" /></svg>,
  share: <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>,
};
const FAB: { mode: Mode; label: string; color: string }[] = [
  { mode: 'question', label: 'Ask a question', color: 'bg-harbor text-white' },
  { mode: 'comment', label: 'Leave a comment', color: 'bg-[#8C4A3C] text-white' },
  { mode: 'rate', label: 'Rate it', color: 'bg-[#D9A441] text-white' },
  { mode: 'share', label: 'Share', color: 'bg-[#3E6B48] text-white' },
];

export function Conversation({ target, communityId, posts, curator, curatorTitle, tags, community, noun, share }: {
  target: Target; communityId: string; posts: Post[]; curator?: string | null; curatorTitle?: string | null;
  tags?: string[] | null; community: string; noun: string; share: ShareInfo;
}) {
  const [open, setOpen] = useState<Mode | null>(null);
  const [me, setMe] = useState<{ author: boolean; name?: string }>({ author: false });
  useEffect(() => { whoAmI(communityId).then(setMe).catch(() => {}); }, [communityId]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);

  const visitorRatings = posts.filter((p) => !p.is_author && p.rating);
  const avg = visitorRatings.length ? visitorRatings.reduce((a, p) => a + (p.rating || 0), 0) / visitorRatings.length : 0;
  const authorRating = [...posts].reverse().find((p) => p.is_author && p.rating);
  const questions = posts.filter((p) => p.kind === 'question');
  const comments = posts.filter((p) => p.kind === 'comment');
  const steward = curatorTitle || 'Town steward';
  const badge: Record<Mode, string | null> = {
    question: questions.length ? String(questions.length) : null,
    comment: comments.length ? String(comments.length) : null,
    rate: visitorRatings.length ? avg.toFixed(1) : null,
    share: null,
  };

  return (
    <section className="mt-12 border-t border-line pt-8" id="conversation" data-testid="comments">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl">What people are saying</h2>
          <p className="mt-1 text-sm text-muted" data-testid="rating-summary">
            {visitorRatings.length
              ? <><Stars value={avg} /> <span className="ml-1 font-semibold text-ink">{avg.toFixed(1)}</span> from {visitorRatings.length} visitor rating{visitorRatings.length > 1 ? 's' : ''}</>
              : `No visitor ratings for ${noun} yet.`}
          </p>
        </div>
        {authorRating && (
          <div className="rounded-lg border border-harbor/30 bg-[#EEF3F6] px-3 py-2 text-sm" data-testid="author-rating">
            <p className="text-xs uppercase tracking-wide text-harbor">{steward}&rsquo;s rating</p>
            <p><Stars value={authorRating.rating!} /> <span className="font-semibold">{authorRating.author_name}</span></p>
          </div>
        )}
      </div>

      {me.author && target.community_id == null && <AuthorTags target={target} communityId={communityId} tags={tags || []} community={community} />}

      {questions.length > 0 && (
        <div className="mt-6">
          <h3 className="font-serif text-lg">Questions</h3>
          <ul className="mt-2 space-y-3">{questions.map((q) => <Item key={q.id} p={q} steward={steward} me={me} communityId={communityId} />)}</ul>
        </div>
      )}
      {comments.length > 0 && (
        <div className="mt-6">
          <h3 className="font-serif text-lg">Comments and ratings ({comments.length})</h3>
          <ul className="mt-2 space-y-3">{comments.map((c) => <Item key={c.id} p={c} steward={steward} me={me} communityId={communityId} />)}</ul>
        </div>
      )}
      {!posts.length && (
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-muted">Be the first. Tap
          {FAB.map((f) => <button key={f.mode} type="button" onClick={() => setOpen(f.mode)} className={`inline-flex h-7 w-7 items-center justify-center rounded-full ${f.color} [&_svg]:h-4 [&_svg]:w-4`} aria-label={f.label}>{ICONS[f.mode]}</button>)}
          to ask, comment, rate or share.</p>
      )}
      {/* Room so the floating buttons never cover the last post. */}
      <div className="h-24" aria-hidden />

      <div className="fab-dock" role="toolbar" aria-label="Ask, comment, rate or share" data-testid="fab-dock">
        {FAB.map((f, i) => (
          <button key={f.mode} type="button" className={`fab ${f.color} ${open === f.mode ? 'fab-active' : ''}`} style={{ animationDelay: `${i * 0.35}s, ${i * 0.08}s` }}
            aria-label={f.label} aria-expanded={open === f.mode} onClick={() => setOpen(open === f.mode ? null : f.mode)} data-testid={`fab-${f.mode}`}>
            {ICONS[f.mode]}
            {badge[f.mode] && <span className="fab-badge">{badge[f.mode]}</span>}
            <span className="fab-tip">{f.label}</span>
          </button>
        ))}
      </div>

      {open && (
        <>
          <button type="button" className="fab-scrim" aria-label="Close" onClick={() => setOpen(null)} />
          <div className="fab-panel" role="dialog" aria-modal="false" aria-label={FAB.find((f) => f.mode === open)!.label} data-testid="fab-panel">
            <div className="mb-3 flex items-center gap-3">
              <span className={`inline-flex h-9 w-9 flex-none items-center justify-center rounded-full ${FAB.find((f) => f.mode === open)!.color} [&_svg]:h-5 [&_svg]:w-5`}>{ICONS[open]}</span>
              <p className="font-serif text-xl">{open === 'question' ? `Ask about ${noun}` : open === 'comment' ? 'Share a memory or a correction' : open === 'rate' ? `Rate ${noun}` : `Share ${noun}`}</p>
              <button type="button" className="ml-auto rounded-full px-2 text-2xl leading-none text-muted hover:text-ink" aria-label="Close" onClick={() => setOpen(null)}>×</button>
            </div>
            {open === 'share'
              ? <ShareBar url={share.url} title={share.title} text={share.text} image={share.image} compact />
              : <QuickForm key={open} mode={open} onDone={() => setTimeout(() => setOpen(null), 2600)} target={target} communityId={communityId} me={me} reviewer={curator || 'the town steward'} steward={steward} noun={noun} />}
          </div>
        </>
      )}
    </section>
  );
}

function QuickForm({ mode, onDone, target, communityId, me, reviewer, steward, noun }: {
  mode: 'comment' | 'question' | 'rate'; onDone: () => void; target: Target; communityId: string; me: { author: boolean; name?: string }; reviewer: string; steward: string; noun: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [t0, setT0] = useState(0);
  const [rating, setRating] = useState(0);
  const [done, setDone] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { setT0(Date.now()); form.current?.querySelector<HTMLElement>('input:not([type=hidden]),textarea')?.focus(); }, []);
  const submit = (f: FormData) => start(async () => {
    setMsg(null);
    f.set('kind', mode === 'question' ? 'question' : 'comment');
    f.set('rating', mode === 'question' ? '' : String(rating || ''));
    const r = await postComment(target, communityId, f);
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    form.current?.reset(); setRating(0); setT0(Date.now()); setDone(true); onDone();
    if (r.live) { setMsg({ ok: true, text: 'Posted. It is live now under your name.' }); router.refresh(); return; }
    const what = mode === 'question' ? 'Your question' : mode === 'rate' ? 'Your rating' : 'Your comment';
    setMsg({ ok: true, text: `Thanks. ${what} will appear once ${reviewer} has reviewed it.` });
  });
  return (
    <form ref={form} className="space-y-3" action={submit}>
      {done && <div className="fab-done" aria-hidden>✓</div>}
      {me.author && <p className="rounded-md bg-[#EEF3F6] px-3 py-2 text-xs text-harbor" data-testid="author-banner">Signed in as an author: this goes live at once as <strong>{me.name}</strong>, marked {steward.toLowerCase()}.</p>}
      {mode !== 'question' && <div className={mode === 'rate' ? 'flex justify-center py-1 [&_button]:text-4xl' : ''}><StarPicker value={rating} onChange={setRating} /></div>}
      {!me.author && <input name="author_name" required maxLength={60} className="field" placeholder="Your name" aria-label="Your name" data-testid="comment-name" />}
      <textarea name="body" required={mode !== 'rate'} minLength={2} maxLength={2000} rows={mode === 'rate' ? 2 : 4} className="field" data-testid="comment-body"
        aria-label={mode === 'question' ? 'Your question' : mode === 'rate' ? 'A few words (optional)' : 'Your comment'}
        placeholder={mode === 'question' ? `What would you like to know about ${noun}?` : mode === 'rate' ? 'A few words (optional)' : 'A memory, a story, a correction…'} />
      <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <input type="hidden" name="t" value={t0} />
      <button className="btn-primary w-full" disabled={pending || (mode === 'rate' && !rating)} data-testid="comment-submit">
        {pending ? 'Sending…' : mode === 'question' ? 'Ask' : mode === 'rate' ? (rating ? `Submit ${rating}-star rating` : 'Tap a star') : 'Post comment'}
      </button>
      {!me.author && !msg && <p className="text-center text-xs text-muted">Everything is reviewed by {reviewer} before it appears.</p>}
      {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`} data-testid="comment-status">{msg.text}</p>}
    </form>
  );
}

function Item({ p, steward, me, communityId }: { p: Post; steward: string; me: { author: boolean }; communityId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(p.reply || '');
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <li className={`rounded-lg border p-4 ${p.is_author ? 'border-harbor/30 bg-[#F4F7F9]' : 'border-line bg-paper'}`} data-testid={p.kind === 'question' ? 'question' : 'comment'}>
      <p className="text-sm">
        {p.kind === 'question' && <span className="mr-1.5 rounded bg-sand px-1.5 py-0.5 text-[11px] uppercase tracking-wide text-ink">Question</span>}
        <span className="font-semibold text-ink">{p.author_name}</span>
        {p.is_author && <span className="ml-1.5 rounded bg-harbor px-1.5 py-0.5 text-[11px] text-white" data-testid="author-badge">{steward}</span>}
        <span className="text-muted"> · {formatDate(p.created_at)}</span>
        {p.rating ? <span className="ml-2"><Stars value={p.rating} size="text-sm" /></span> : null}
      </p>
      {p.body && <p className="mt-1 whitespace-pre-line text-ink/90">{p.body}</p>}
      {p.reply && !open && (
        <div className="mt-3 border-l-2 border-harbor pl-3 text-sm" data-testid="answer">
          <p className="text-xs text-harbor">{p.kind === 'question' ? 'Answer' : 'Reply'} from <strong>{p.reply_name || steward}</strong>{p.replied_at ? ` · ${formatDate(p.replied_at)}` : ''}</p>
          <p className="mt-0.5 whitespace-pre-line text-ink/90">{p.reply}</p>
        </div>
      )}
      {me.author && !open && <button className="mt-2 text-xs text-harbor hover:underline" onClick={() => setOpen(true)} data-testid="author-reply-open">{p.reply ? 'Edit answer' : p.kind === 'question' ? 'Answer' : 'Reply'}</button>}
      {me.author && open && (
        <div className="mt-3 space-y-2">
          <textarea className="field" rows={2} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} data-testid="author-reply-text" />
          <div className="flex gap-2 text-sm">
            <button className="btn-primary" disabled={pending} data-testid="author-reply-save" onClick={() => start(async () => {
              setErr(null); const r = await replyPublic(communityId, p.id, text); if (!r.ok) { setErr(r.error); return; } setOpen(false); router.refresh();
            })}>{pending ? 'Saving…' : 'Publish answer'}</button>
            <button className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
          {err && <p className="text-sm text-brick">{err}</p>}
        </div>
      )}
    </li>
  );
}

function AuthorTags({ target, communityId, tags, community }: { target: Target; communityId: string; tags: string[]; community: string }) {
  const router = useRouter();
  const [list, setList] = useState(tags);
  const [draft, setDraft] = useState('');
  const [pending, start] = useTransition();
  const [note, setNote] = useState<string | null>(null);
  const save = (next: string[]) => start(async () => {
    setNote(null); const r = await setTags(target, communityId, next);
    if (!r.ok) { setNote(r.error); return; } setList(next); setNote('Tags saved.'); router.refresh();
  });
  return (
    <div className="mt-5 rounded-lg border border-dashed border-harbor/40 p-3 text-sm" data-testid="author-tags">
      <p className="text-xs uppercase tracking-wide text-harbor">Author tools · tags</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {list.map((t) => (
          <span key={t} className="chip">#{t} <button type="button" aria-label={`Remove tag ${t}`} className="ml-1 text-muted hover:text-brick" onClick={() => save(list.filter((x) => x !== t))}>×</button></span>
        ))}
        <form className="flex gap-1.5" onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { save([...list, draft.trim()]); setDraft(''); } }}>
          <input className="field h-8 w-40 py-1" placeholder="Add a tag" value={draft} onChange={(e) => setDraft(e.target.value)} data-testid="author-tag-input" />
          <button className="btn-ghost px-2 py-1" disabled={pending} data-testid="author-tag-add">Add</button>
        </form>
      </div>
      {note && <p className="mt-1 text-xs text-muted">{note} <a className="text-harbor hover:underline" href={`/${community}`}>Tags help visitors search the map.</a></p>}
    </div>
  );
}
