import type { Source } from '@/lib/types';
export function Sources({ sources }: { sources: Source[] }) {
  if (!sources?.length) return null;
  return (
    <section className="mt-10 border-t border-line pt-6">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted">Sources</h2>
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
        {sources.map((s, i) => <li key={i}>{s.url ? <a href={s.url} className="text-harbor underline-offset-2 hover:underline" target="_blank" rel="noopener noreferrer">{s.label}</a> : s.label}</li>)}
      </ol>
    </section>
  );
}
