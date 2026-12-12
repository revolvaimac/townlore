import { Footer, Masthead } from '@/components/Masthead';
import { NARRATOR_VOICES, SAMPLE_TEXT } from '@/lib/narration';

export const metadata = { title: 'Narrator voice samples · townlore', robots: { index: false } };

export default function Voices() {
  return (
    <>
      <Masthead />
      <main className="mx-auto max-w-2xl px-4 py-12">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-harbor">Guided tour narration</p>
        <h1 className="mt-2 font-serif text-4xl text-ink">Pick a narrator voice</h1>
        <p className="mt-3 text-muted">Stock ElevenLabs voices, British English, male. This is a narrator, not Howe Allen’s own voice. Each sample reads the same lines:</p>
        <blockquote className="mt-3 border-l-2 border-line pl-4 font-serif italic text-ink">{SAMPLE_TEXT}</blockquote>
        <ul className="mt-8 space-y-4">
          {NARRATOR_VOICES.map((v) => (
            <li key={v.slug} className="rounded-2xl border border-line bg-paper p-5" data-testid="voice-sample">
              <p className="font-serif text-2xl text-ink">{v.name}</p>
              <p className="text-sm text-muted">{v.note}</p>
              <audio controls preload="none" src={`/voice-samples/${v.slug}`} className="mt-3 w-full" />
            </li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}
