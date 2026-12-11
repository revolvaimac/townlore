import { iconPath } from '@/lib/icons';
export function Icon({ name, size = 18, className = '', strokeWidth = 1.8 }: { name: string; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={iconPath(name)} />
    </svg>
  );
}
export function Wordmark({ className = '' }: { className?: string }) {
  // Concept mark: map pin holding an open book. Not a cleared trademark.
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
        <path d="M11 25s-9-8.2-9-14.5a9 9 0 0 1 18 0C20 16.8 11 25 11 25z" fill="#2F5D7C" />
        <path d="M5.6 8.2c1.9-.6 3.8-.4 5.4.8 1.6-1.2 3.5-1.4 5.4-.8v6.6c-1.9-.6-3.8-.4-5.4.8-1.6-1.2-3.5-1.4-5.4-.8z" fill="#FBF8F2" />
        <path d="M11 9v6.6" stroke="#2F5D7C" strokeWidth="1" />
      </svg>
      <span className="font-serif text-[1.35rem] leading-none tracking-tight text-ink">townlore</span>
    </span>
  );
}
