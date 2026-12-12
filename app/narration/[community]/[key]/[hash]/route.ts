// Recorded tour narration (ElevenLabs, voice George). Each URL carries a hash of the exact words, so the
// file is rendered once on first request, cached as a static file, and replaced only when the text changes.
// Only published places of published towns can be narrated, so visitors can't spend the API quota on other text.
import { getAtlas } from '@/lib/data';
import { NARRATOR, chapterText, introText, narrationHash, synthesize } from '@/lib/narration';

export const dynamicParams = true;
export const revalidate = false;
export function generateStaticParams() { return []; }

export async function GET(_: Request, { params }: { params: { community: string; key: string; hash: string } }) {
  const atlas = await getAtlas(params.community);
  if (!atlas || !atlas.community.is_published) return new Response('Not found', { status: 404 });
  let text: string | null = null;
  if (params.key === 'intro') text = introText(atlas.community);
  else {
    const p = atlas.places.find((x) => x.slug === params.key && x.status === 'published');
    if (p) text = chapterText(p);
  }
  if (!text || (await narrationHash(text)) !== params.hash.replace(/\.mp3$/, '')) return new Response('Not found', { status: 404 });
  const r = await synthesize(NARRATOR.id, text);
  if (!r.ok) return new Response(`Narration unavailable: ${r.error}`, { status: 503, headers: { 'cache-control': 'no-store' } });
  return new Response(r.audio, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=31536000, immutable' } });
}
