// Narrator voice samples for Denis to choose from. Rendered once at build time with the ElevenLabs key
// (ELEVENLABS_API_KEY, Production only) and then served as a static file, so visitors never trigger API calls.
import { NARRATOR_VOICES, SAMPLE_TEXT, synthesize } from '@/lib/narration';

export const dynamic = 'force-static';
export const dynamicParams = false;
export function generateStaticParams() { return NARRATOR_VOICES.map((v) => ({ voice: v.slug })); }

export async function GET(_: Request, { params }: { params: { voice: string } }) {
  const v = NARRATOR_VOICES.find((x) => x.slug === params.voice);
  if (!v) return new Response('Not found', { status: 404 });
  const r = await synthesize(v.id, SAMPLE_TEXT);
  if (!r.ok) return new Response(`Sample unavailable: ${r.error}`, { status: 503, headers: { 'content-type': 'text/plain' } });
  return new Response(r.audio, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
}
