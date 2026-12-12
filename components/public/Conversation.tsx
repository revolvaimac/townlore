'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { postComment, replyPublic, setTags, whoAmI } from '@/app/actions';
import type { Post, Target } from '@/lib/data';
import { formatDate } from '@/lib/text';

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

type Mode = 'comment' | 'question' | 'rate';

export function Conversation({ target, communityId, posts, curator, curatorTitle, tags, community, noun }: {
  target: Target; communityId: string; posts: Post[]; curator?: string | null; curatorTitle?: string | null;
  tags?: string[] | null; community: string; noun: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [t0, setT0] = useState(0);
  const [mode, setMode] = useState<Mode>('comment');
  const [rating, setRating] = useState(0);
  const [me, setMe] = useState<{ author: boolean; name?: string }>({ author: false });
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { setT0(Date.now()); whoAmI(communityId).then(setMe).catch(() => {}); }, [communityId]);

  const visitorRatings = posts.filter((p) => !p.is_author && p.rating);
  const avg = visitorRatings.length ? visitorRatings.reduce((a, p) => a + (p.rating || 0), 0) / visitorRatings.length : 0;
  const authorRating = [...posts].reverse().find((p) => p.is_author && p.rating);
  const questions = posts.filter((p) => p.kind === 'question');
  const comments = posts.filter((p) => p.kind === 'comment');
  const steward = curatorTitle || 'Town steward';
  const reviewer = curator || 'the town steward';

  const submit = (f: FormData) => start(async () => {
    setMsg(null);
    f.set('kind', mode === 'question' ? 'question' : 'comment');
    f.set('rating', mode === 'question' ? '' : String(rating || ''));
    const r = await postComment(target, communityId, f);
    if (!r.ok) { setMsg({ ok: false, text: r.error }); return; }
    form.current?.reset(); setRating(0); setT0(Date.now());
    if (r.live) { setMsg({ ok: true, text: 'Posted. It is live now under your name.' }); router.refresh(); return; }
    const what = mode === 'question' ? 'Your question' : mode === 'rate' ? 'Your rating' : 'Your comment';
    setMsg({ ok: true, text: `Thanks. ${what} will appear once ${reviewer} has reviewed it.` });
  });

  return (
    <section className="mt-12 border-t border-line pt-8" id="conversation" data-testid="comments">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-2xl">Ratings, questions and comments</h2>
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
      <div className="mt-6">
        <h3 className="font-serif text-lg">Comments and ratings{comments.length ? ` (${comments.length})` : ''}</h3>
        {comments.length > 0
          ? <ul className="mt-2 space-y-3">{comments.map((c) => <Item key={c.id} p={c} steward={steward} me={me} communityId={communityId} />)}</ul>
          : <p className="mt-1 text-sm text-muted">Know something about {noun}? Share a memory, a correction or a rating.</p>}
      </div>

      <div className="mt-8 rounded-xl border border-line bg-paper p-4">
        <div className="mb-3 flex flex-wrap gap-2" role="tablist" aria-label="What would you like to do?">
          {([['comment', 'Leave a comment'], ['question', 'Ask a question'], ['rate', 'Rate it']] as const).map(([m, label]) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className="chip" aria-pressed={mode === m}
              onClick={() => { setMode(m); setMsg(null); }} data-testid={`mode-${m}`}>{label}</button>
          ))}
        </div>
        {me.author && <p className="mb-3 rounded-md bg-[#EEF3F6] px-3 py-2 text-sm text-harbor" data-testid="author-banner">You are signed in as an author. What you post goes live at once as <strong>{me.name}</strong>, marked {steward.toLowerCase()}.</p>}
        <form ref={form} className="space-y-3" action={submit}>
          {mode !== 'question' && (
            <div><span className="label">{mode === 'rate' ? 'Your rating' : 'Rating (optional)'}</span><StarPicker value={rating} onChange={setRating} /></div>
          )}
          <div className={`grid gap-3 ${me.author ? '' : 'sm:grid-cols-[220px_1fr]'}`}>
            {!me.author && <div><label className="label" htmlFor="c-name">Your name</label><input id="c-name" name="author_name" required maxLength={60} className="field" data-testid="comment-name" /></div>}
            <div>
              <label className="label" htmlFor="c-body">{mode === 'question' ? 'Your question' : mode === 'rate' ? 'A few words (optional)' : 'Comment'}</label>
              <textarea id="c-body" name="body" required={mode !== 'rate'} minLength={2} maxLength={2000} rows={3} className="field" data-testid="comment-body"
                placeholder={mode === 'question' ? `What would you like to know about ${noun}?` : ''} />
            </div>
          </div>
          <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
          <input type="hidden" name="t" value={t0} />
          <div className="flex flex-wrap items-center gap-3">
            <button className="btn-primary" disabled={pending || (mode === 'rate' && !rating)} data-testid="comment-submit">
              {pending ? 'Sending…' : mode === 'question' ? 'Ask' : mode === 'rate' ? 'Submit rating' : 'Post comment'}
            </button>
            {!me.author && <span className="text-xs text-muted">Everything is reviewed by {reviewer} before it appears.</span>}
          </div>
          {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-[#355A2F]' : 'text-brick'}`} data-testid="comment-status">{msg.text}</p>}
        </form>
      </div>
    </section>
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
