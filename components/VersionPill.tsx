import Link from 'next/link';
import { APP_VERSION } from '@/lib/changelog';

export function VersionPill({ className = '' }: { className?: string }) {
  return (
    <Link href="/changelog" className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-semibold text-harbor hover:border-harbor ${className}`} title="What’s new in townlore" data-testid="version-pill">
      v{APP_VERSION}<span className="hidden font-normal text-muted sm:inline">· what’s new</span>
    </Link>
  );
}
