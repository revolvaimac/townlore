import { streetViewEmbedUrl, streetViewUrl } from '@/lib/streetview';

/** Interactive street-level panorama shown in the page. Drag to look around; arrows move along the street. */
export function StreetView({ lat, lng, name, height = 260, className = '' }: { lat: number; lng: number; name: string; height?: number; className?: string }) {
  return (
    <section className={className} data-testid="street-view-embed">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">Street level</h3>
        <a href={streetViewUrl(lat, lng)} target="_blank" rel="noopener noreferrer" className="text-xs text-harbor hover:underline" data-testid="street-view">Open full screen ↗</a>
      </div>
      <iframe
        title={`Street-level view near ${name}`}
        src={streetViewEmbedUrl(lat, lng)}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        style={{ height }}
        className="w-full rounded-lg border border-line bg-sand"
      />
      <p className="mt-1 text-[11px] text-muted">Drag to look around. Imagery © Google; it may be a few years old.</p>
    </section>
  );
}
