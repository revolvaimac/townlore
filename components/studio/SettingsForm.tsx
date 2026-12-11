'use client';
import { useState, useTransition } from 'react';
import { saveSettings } from '@/app/studio/actions';
import type { Community } from '@/lib/types';
import { PhotoField } from './PhotoField';

export function SettingsForm({ c }: { c: Community }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [photo, setPhoto] = useState(c.curator_photo_url || '');
  const [cover, setCover] = useState(c.cover_image_url || '');
  return (
    <form action={(f) => start(async () => { const r = await saveSettings(c.slug, f); setMsg(r.ok ? 'Saved.' : r.error); })} className="grid max-w-4xl gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className="label">Tagline</label><input name="tagline" defaultValue={c.tagline || ''} className="field font-serif" /></div>
      <div className="sm:col-span-2"><label className="label">Introduction</label><textarea name="intro" rows={4} defaultValue={c.intro || ''} className="field" /></div>
      <div><label className="label">Curator name</label><input name="curator_name" defaultValue={c.curator_name || ''} className="field" /></div>
      <div><label className="label">Presented by line</label><input name="presented_by" defaultValue={c.presented_by || ''} className="field" /></div>
      <div className="sm:col-span-2"><label className="label">Curator bio</label><textarea name="curator_bio" rows={3} defaultValue={c.curator_bio || ''} className="field" /></div>
      <PhotoField communityId={c.id} name="curator_photo_url" value={photo} onChange={setPhoto} label="Curator photo" />
      <div className="space-y-3"><PhotoField communityId={c.id} name="cover_image_url" value={cover} onChange={setCover} label="Cover photo" /><input name="cover_image_credit" defaultValue={c.cover_image_credit || ''} placeholder="Cover photo credit" className="field" /></div>
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</button>{msg && <span className="ml-3 text-sm text-muted">{msg}</span>}</div>
    </form>
  );
}
