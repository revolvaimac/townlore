/** ElevenLabs narration. Stock (premade) voices only, never a cloned voice. Server-side only. */
export const NARRATOR_VOICES = [
  { slug: 'george', id: 'JBFqnCBsd6RMkjVDRZzb', name: 'George', note: 'British, warm; ElevenLabs lists it for narration' },
  { slug: 'daniel', id: 'onwK4e9ZLuTAKqWW03F9', name: 'Daniel', note: 'British, authoritative; ElevenLabs lists it for news' },
];
export const NARRATION_MODEL = 'eleven_multilingual_v2';
export const SAMPLE_TEXT = 'Welcome to Fairhaven. Our first stop is the Millicent Library, given to the town in 1893 by the family of Millicent Gifford Rogers, and built in her memory. Take a moment to look up at the stonework before we walk on.';

export async function synthesize(voiceId: string, text: string): Promise<{ ok: true; audio: ArrayBuffer } | { ok: false; error: string }> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return { ok: false, error: 'no API key in this environment' };
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: NARRATION_MODEL, voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true } }),
    });
    if (!r.ok) return { ok: false, error: `ElevenLabs HTTP ${r.status}` };
    return { ok: true, audio: await r.arrayBuffer() };
  } catch (e) { return { ok: false, error: (e as Error).message }; }
}

/** Chosen narrator: George (Denis picked him on Dec 11, 2026). */
export const NARRATOR = NARRATOR_VOICES[0];

type NPlace = { name: string; why_stop?: string | null; summary?: string | null };
type NTown = { name: string; tagline?: string | null; intro?: string | null };
export const chapterText = (p: NPlace) => `${p.name}. ${p.why_stop ? `${p.why_stop} ${p.summary || ''}`.trim() : p.summary || ''}`.trim();
export const introText = (c: NTown) => [`Welcome to ${c.name}`, c.tagline, c.intro].filter(Boolean).map((s) => String(s).trim().replace(/[.!?]?$/, '.')).join(' ');

/** Short content hash, so the audio URL changes whenever the words or the voice change. */
export async function narrationHash(text: string) {
  const { createHash } = await import('node:crypto');
  return createHash('sha256').update(`${NARRATOR.id}|${NARRATION_MODEL}|${text}`).digest('hex').slice(0, 16);
}
