const map: Record<string, string> = { published: 'bg-[#E3EEE0] text-[#355A2F]', draft: 'bg-sand text-muted', scheduled: 'bg-[#E1EAF1] text-harbor', archived: 'bg-[#EEE] text-[#777]' };
export function StatusPill({ status, extra }: { status: string; extra?: string }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${map[status] || ''}`}>{status}{extra ? ` · ${extra}` : ''}</span>;
}
