'use client';
import { useState, useTransition } from 'react';
import { deleteItem, saveCategory } from '@/app/studio/actions';
import { Icon } from '@/components/Icon';
import { ICON_NAMES } from '@/lib/icons';
import type { Category } from '@/lib/types';

function Row({ community, cat }: { community: string; cat: Category | null }) {
  const [icon, setIcon] = useState(cat?.icon || 'pin');
  const [color, setColor] = useState(cat?.color || '#2F5D7C');
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form action={(f) => start(async () => { const r = await saveCategory(community, cat?.id || null, f); setMsg(r.ok ? 'Saved.' : r.error); if (r.ok && !cat) (document.getElementById('new-cat') as HTMLFormElement)?.reset(); })}
      id={cat ? undefined : 'new-cat'} className="grid items-end gap-3 rounded-xl border border-line bg-paper p-4 sm:grid-cols-[auto_1fr_150px_90px_70px_auto]" data-testid={cat ? 'category-row' : 'category-new'}>
      <span className="grid h-10 w-10 place-items-center rounded-full text-white" style={{ background: color }}><Icon name={icon} size={18} /></span>
      <div><label className="label">Name</label><input name="name" defaultValue={cat?.name} required className="field" placeholder="New category" /></div>
      <div><label className="label">Icon</label><select name="icon" value={icon} onChange={(e) => setIcon(e.target.value)} className="field">{ICON_NAMES.map((n) => <option key={n}>{n}</option>)}</select></div>
      <div><label className="label">Color</label><input type="color" name="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-[38px] w-full rounded-md border border-line" /></div>
      <div><label className="label">Order</label><input name="sort_order" type="number" defaultValue={cat?.sort_order ?? 200} className="field" /></div>
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{cat ? 'Save' : 'Add'}</button>
        {cat && <button type="button" className="btn-ghost" onClick={() => { if (confirm(`Remove ${cat.name}? Places keep their pins but lose this category.`)) start(async () => { const r = await deleteItem(community, 'categories', cat.id); setMsg(r.ok ? 'Removed.' : r.error); }); }}>Remove</button>}
      </div>
      <input type="hidden" name="description" value={cat?.description || ''} />
      {msg && <p className="text-sm text-muted sm:col-span-6">{msg}</p>}
    </form>
  );
}

export function CategoryEditor({ community, categories }: { community: string; categories: Category[] }) {
  return <div className="space-y-3"><Row community={community} cat={null} />{categories.map((c) => <Row key={c.id} community={community} cat={c} />)}</div>;
}
