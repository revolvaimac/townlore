import Link from 'next/link';
export function Tags({ community, tags }: { community: string; tags: string[] }) {
  if (!tags?.length) return null;
  return (
    <ul className="mt-6 flex flex-wrap gap-1.5" aria-label="Tags" data-testid="tags">
      {tags.map((t) => <li key={t}><Link href={`/${community}?q=${encodeURIComponent(t)}`} className="chip">#{t}</Link></li>)}
    </ul>
  );
}
