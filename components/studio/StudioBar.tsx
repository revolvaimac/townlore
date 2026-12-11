import Link from 'next/link';
import { Wordmark } from '@/components/Icon';
import { VersionPill } from '@/components/VersionPill';
import { signOut } from '@/app/studio/actions';

export function StudioBar({ community, email }: { community?: { slug: string; name: string }; email?: string | null }) {
  return (
    <header className="border-b border-line bg-paper">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 px-4">
        <Link href="/studio"><Wordmark /></Link>
        <span className="rounded bg-harbor px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-white">Studio</span>
        <VersionPill />
        {community && <Link href={`/studio/${community.slug}`} className="font-serif text-lg">{community.name}</Link>}
        <div className="ml-auto flex items-center gap-3 text-sm">
          {community && <Link href={`/${community.slug}`} className="text-harbor hover:underline" target="_blank">View public site ↗</Link>}
          {email && <span className="hidden text-muted sm:inline">{email}</span>}
          <form action={signOut}><button className="text-muted hover:text-ink">Sign out</button></form>
        </div>
      </div>
    </header>
  );
}
