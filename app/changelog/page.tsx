import Link from 'next/link';
import { Footer, Masthead } from '@/components/Masthead';
import { RELEASES } from '@/lib/changelog';

export const metadata = { title: 'What’s new' };

export default function Changelog() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
  return (
    <>
      <Masthead />
      <main className="mx-auto max-w-2xl px-4 py-10" data-testid="changelog">
        <Link href="/fairhaven" className="text-sm text-harbor hover:underline">← Back to Fairhaven</Link>
        <h1 className="mt-4 font-serif text-4xl">What’s new in townlore</h1>
        <p className="mt-2 text-sm text-muted">The newest version is at the top. If the pill at the top of the page doesn’t show v{RELEASES[0].version}, refresh the page.{sha ? ` Build ${sha}.` : ''}</p>
        <ol className="mt-8 space-y-10">
          {RELEASES.map((r, i) => (
            <li key={r.version} id={`v${r.version}`}>
              <h2 className="flex items-baseline gap-3 font-serif text-2xl">v{r.version}{i === 0 && <span className="rounded-full bg-[#E3EEDD] px-2 py-0.5 font-sans text-xs font-semibold text-[#355A2F]">Current</span>}<span className="ml-auto font-sans text-sm text-muted">{r.date}</span></h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-ink">{r.shipped.map((s) => <li key={s}>{s}</li>)}</ul>
              {r.notYet?.length ? (<>
                <h3 className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#7A4B12]">Not done yet, or limited</h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">{r.notYet.map((s) => <li key={s}>{s}</li>)}</ul>
              </>) : null}
            </li>
          ))}
        </ol>
      </main>
      <Footer />
    </>
  );
}
