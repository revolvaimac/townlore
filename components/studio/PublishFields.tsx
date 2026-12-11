'use client';
import { useState } from 'react';

function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso); const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
}

export function PublishFields({ status, publishedAt }: { status: string; publishedAt: string | null }) {
  const [st, setSt] = useState(status);
  const [when, setWhen] = useState(toLocalInput(publishedAt));
  return (
    <div className="space-y-3">
      <div>
        <span className="label">Status</span>
        <div className="grid grid-cols-2 gap-1.5" role="radiogroup">
          {(['draft', 'published', 'scheduled', 'archived'] as const).map((s) => (
            <label key={s} className={`cursor-pointer rounded-md border px-3 py-2 text-center text-sm capitalize ${st === s ? 'border-harbor bg-harbor text-white' : 'border-line bg-white'}`}>
              <input type="radio" name="status" value={s} checked={st === s} onChange={() => setSt(s)} className="sr-only" data-testid={`status-${s}`} />{s}
            </label>
          ))}
        </div>
      </div>
      {(st === 'scheduled' || st === 'published') && (
        <div>
          <label className="label" htmlFor="published_at">{st === 'scheduled' ? 'Publish on' : 'Publication date'}</label>
          <input id="published_at" type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} />
          <input type="hidden" name="published_at" value={when ? new Date(when).toISOString() : ''} />
        </div>
      )}
    </div>
  );
}
