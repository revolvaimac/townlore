export function slugify(s: string) {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
}
export function parseSources(text: string): { label: string; url?: string }[] {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.*?)\s*[|]\s*(https?:\/\/\S+)$/) || l.match(/^(.*?)\s+(https?:\/\/\S+)$/);
    if (m) return { label: m[1].trim() || m[2], url: m[2] };
    if (/^https?:\/\//.test(l)) return { label: l, url: l };
    return { label: l };
  });
}
export function sourcesToText(s: { label: string; url?: string }[] | null | undefined) {
  return (s || []).map((x) => (x.url ? `${x.label} | ${x.url}` : x.label)).join('\n');
}
export function formatDate(d: string | null) {
  if (!d) return '';
  return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' });
}
export function isLive(status: string, publishedAt: string | null) {
  return status === 'published' || (status === 'scheduled' && !!publishedAt && new Date(publishedAt) <= new Date());
}
