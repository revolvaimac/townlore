import Link from 'next/link';
import { Wordmark } from './Icon';
import { VersionPill } from './VersionPill';

export function Masthead({ community, active }: { community?: { slug: string; name: string }; active?: 'explore' | 'stories' | 'areas' }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4">
        <Link href="/" aria-label="townlore home"><Wordmark /></Link>
        <VersionPill />
        {community && (
          <span className="hidden items-center gap-2 text-sm text-muted sm:flex">
            <span aria-hidden>/</span>
            <Link href={`/${community.slug}`} className="font-serif text-base text-ink">{community.name}</Link>
          </span>
        )}
        <nav className="ml-auto flex items-center gap-1 text-sm" aria-label="Primary">
          {community ? (
            <>
              {/* Phones: one menu button so the bar never runs off the screen. */}
              <details className="relative sm:hidden" data-testid="nav-menu">
                <summary className="cursor-pointer list-none rounded px-3 py-1.5 text-muted hover:text-ink [&::-webkit-details-marker]:hidden">Menu ▾</summary>
                <div className="absolute right-0 top-full z-40 mt-1 flex w-44 flex-col rounded-lg border border-line bg-paper p-1 shadow-lg">
                  <Link href={`/${community.slug}`} className="rounded px-3 py-2 hover:bg-sand">Explore</Link>
                  <Link href={`/${community.slug}/stories`} className="rounded px-3 py-2 hover:bg-sand">Stories</Link>
                  <Link href={`/${community.slug}/areas`} className="rounded px-3 py-2 hover:bg-sand">Areas</Link>
                </div>
              </details>
              <Link href={`/${community.slug}`} className={`hidden rounded px-3 py-1.5 sm:inline ${active === 'explore' ? 'bg-sand text-ink' : 'text-muted hover:text-ink'}`}>Explore</Link>
              <Link href={`/${community.slug}/stories`} className={`hidden rounded px-3 py-1.5 sm:inline ${active === 'stories' ? 'bg-sand text-ink' : 'text-muted hover:text-ink'}`}>Stories</Link>
              <Link href={`/${community.slug}/areas`} className={`hidden rounded px-3 py-1.5 sm:inline ${active === 'areas' ? 'bg-sand text-ink' : 'text-muted hover:text-ink'}`} data-testid="nav-areas">Areas</Link>
              <Link href={`/${community.slug}/guide`} className="ml-1 whitespace-nowrap rounded-full bg-harbor px-3 py-1.5 text-white hover:bg-harborDark" data-testid="nav-guide">▶ Tour</Link>
            </>
          ) : (
            <Link href="/#towns" className="rounded px-3 py-1.5 text-muted hover:text-ink">Towns</Link>
          )}
        </nav>
      </div>
    </header>
  );
}

export function Footer({ presentedBy }: { presentedBy?: string | null }) {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <span>{presentedBy || 'townlore is a living atlas of local stories.'}</span>
        <span>townlore · <span className="text-ink">powered by revolv</span> · <Link href="/studio" className="underline-offset-2 hover:underline">Studio</Link></span>
      </div>
    </footer>
  );
}
