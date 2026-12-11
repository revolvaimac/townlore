'use client';
import { useState, useTransition } from 'react';
import { saveSettings } from '@/app/studio/actions';
import type { Community } from '@/lib/types';
import { PhotoField } from './PhotoField';
import { GalleryField } from './GalleryField';

export function SettingsForm({ c }: { c: Community }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [photo, setPhoto] = useState(c.curator_photo_url || '');
  const [cover, setCover] = useState(c.cover_image_url || '');
  const missing = [!c.curator_photo_url && 'a portrait photo', !c.curator_bio_approved && 'an approved bio'].filter(Boolean);
  return (
    <form action={(f) => start(async () => { const r = await saveSettings(c.slug, f); setMsg(r.ok ? 'Saved.' : r.error); })} className="grid max-w-4xl gap-5 sm:grid-cols-2">
      <div className="sm:col-span-2"><label className="label">Tagline</label><input name="tagline" defaultValue={c.tagline || ''} className="field font-serif" /></div>
      <div className="sm:col-span-2"><label className="label">Introduction</label><textarea name="intro" rows={4} defaultValue={c.intro || ''} className="field" /></div>
      <div><label className="label">Presented by line</label><input name="presented_by" defaultValue={c.presented_by || ''} className="field" /></div>
      <div className="space-y-3"><PhotoField communityId={c.id} name="cover_image_url" value={cover} onChange={setCover} label="Cover photo (opening screen of the guided tour)" altName="cover_image_alt" creditName="cover_image_credit" credit={c.cover_image_credit} /></div>

      <section className="space-y-4 rounded-xl border border-line bg-paper p-4 sm:col-span-2" data-testid="steward-settings">
        <h2 className="font-serif text-2xl">Town steward and guide</h2>
        {missing.length > 0 && <p className="rounded-md bg-[#FBEBD5] px-3 py-2 text-sm text-[#7A4B12]" data-testid="steward-missing">Still needed: {missing.join(' and ')}. Until then, visitors see the name and title with initials instead of a photo, and no bio.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="curator_name">Name</label><input id="curator_name" name="curator_name" defaultValue={c.curator_name || ''} className="field" /></div>
          <div><label className="label" htmlFor="curator_title">Title</label><input id="curator_title" name="curator_title" defaultValue={c.curator_title || 'Town steward and guide'} className="field" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="curator_bio">Bio (in their own words, or approved by them)</label><textarea id="curator_bio" name="curator_bio" rows={5} defaultValue={c.curator_bio || ''} className="field" /></div>
          <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="curator_bio_approved" defaultChecked={!!c.curator_bio_approved} className="mt-1" /> The steward has approved this bio for the public site.</label>
          <div><label className="label" htmlFor="curator_url">Their website</label><input id="curator_url" name="curator_url" type="url" defaultValue={c.curator_url || ''} placeholder="https://" className="field" /></div>
          <div />
          <PhotoField communityId={c.id} name="curator_photo_url" value={photo} onChange={setPhoto} label="Portrait photo" altName="curator_photo_alt" creditName="curator_photo_credit" credit={c.curator_photo_credit} />
          <div className="sm:col-span-2"><p className="label">More photos of the steward around town</p><GalleryField communityId={c.id} value={c.curator_photos || []} /></div>
        </div>
      </section>
      <div className="sm:col-span-2"><button className="btn-primary" disabled={pending}>{pending ? 'Saving…' : 'Save settings'}</button>{msg && <span className="ml-3 text-sm text-muted">{msg}</span>}</div>
    </form>
  );
}
