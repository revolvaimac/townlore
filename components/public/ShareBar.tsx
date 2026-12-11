'use client';
import { useEffect, useState } from 'react';

type Props = { url: string; title: string; text?: string | null; image?: string | null; compact?: boolean };

/** Share to every major network. Instagram, TikTok and Messages have no web share links, so the
 *  device share sheet ("More") covers them on phones; "Copy link" works everywhere. */
export function ShareBar({ url, title, text, image, compact }: Props) {
  const [copied, setCopied] = useState(false);
  const [canNative, setCanNative] = useState(false);
  useEffect(() => { setCanNative(typeof navigator !== 'undefined' && !!navigator.share); }, []);
  const u = encodeURIComponent(url), t = encodeURIComponent(title), msg = encodeURIComponent(`${title} ${url}`);
  const targets: { name: string; href: string }[] = [
    { name: 'Facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: 'X', href: `https://twitter.com/intent/tweet?url=${u}&text=${t}` },
    { name: 'LinkedIn', href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { name: 'Pinterest', href: `https://pinterest.com/pin/create/button/?url=${u}&description=${t}${image ? `&media=${encodeURIComponent(image)}` : ''}` },
    { name: 'Reddit', href: `https://www.reddit.com/submit?url=${u}&title=${t}` },
    { name: 'WhatsApp', href: `https://wa.me/?text=${msg}` },
    { name: 'Threads', href: `https://www.threads.net/intent/post?text=${msg}` },
    { name: 'Bluesky', href: `https://bsky.app/intent/compose?text=${msg}` },
    { name: 'Email', href: `mailto:?subject=${t}&body=${encodeURIComponent(`${text ? text + '\n\n' : ''}${url}`)}` },
  ];
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); } catch { const i = document.createElement('input'); i.value = url; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); }
    setCopied(true); setTimeout(() => setCopied(false), 1800);
  };
  return (
    <div data-testid="share-bar">
      {!compact && <p className="label">Share</p>}
      <ul className="flex flex-wrap gap-1.5">
        {targets.map((x) => (
          <li key={x.name}><a className="chip" href={x.href} target={x.name === 'Email' ? undefined : '_blank'} rel="noopener noreferrer" data-share={x.name}>{x.name}</a></li>
        ))}
        <li><button type="button" className="chip" onClick={copy} data-share="copy">{copied ? 'Link copied' : 'Copy link'}</button></li>
        {canNative && <li><button type="button" className="chip" data-share="native" onClick={() => navigator.share({ title, text: text || undefined, url }).catch(() => {})}>More (Instagram, TikTok, Messages)</button></li>}
      </ul>
    </div>
  );
}
