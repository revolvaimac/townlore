import Link from 'next/link';
import type { Community } from '@/lib/types';

const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

/** The town's steward and guide: portrait (or initials until a photo is supplied), title, and an approved bio only. */
export function StewardCard({ c, compact = false, dark = false }: { c: Community; compact?: boolean; dark?: boolean }) {
  if (!c.curator_name) return null;
  const title = c.curator_title || 'Town steward and guide';
  const portrait = c.curator_photo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={c.curator_photo_url} alt={`${c.curator_name}, ${title}`} className={`${compact ? 'h-12 w-12' : 'h-20 w-20'} shrink-0 rounded-full object-cover`} data-testid="steward-photo" />
  ) : (
    <span className={`${compact ? 'h-12 w-12 text-base' : 'h-20 w-20 text-2xl'} grid shrink-0 place-items-center rounded-full bg-harbor font-serif text-white`} aria-hidden data-testid="steward-initials">{initials(c.curator_name)}</span>
  );
  return (
    <Link href={`/${c.slug}/steward`} className={`flex items-center gap-3 rounded-xl ${dark ? 'text-white' : 'border border-line bg-paper hover:border-harbor'} ${compact ? 'p-0' : 'p-4'}`} data-testid="steward-card">
      {portrait}
      <span className="min-w-0">
        <span className={`block text-[11px] font-semibold uppercase tracking-[0.16em] ${dark ? 'text-white/75' : 'text-brick'}`}>{title}</span>
        <span className="block font-serif text-lg leading-tight">{c.curator_name}</span>
        {!compact && <span className={`block text-xs ${dark ? 'text-white/75' : 'text-muted'}`}>Meet your guide →</span>}
      </span>
    </Link>
  );
}
