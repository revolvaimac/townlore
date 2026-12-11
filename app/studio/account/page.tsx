import { redirect } from 'next/navigation';
import { StudioBar } from '@/components/studio/StudioBar';
import { AccountForm } from '@/components/studio/AccountForm';
import { createClient } from '@/lib/supabase/server';
export const dynamic = 'force-dynamic';
export default async function Account() {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/studio/login?next=/studio/account');
  const { data: p } = await sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle();
  return (<><StudioBar email={user.email} /><main className="mx-auto max-w-md px-4 py-10">
    <h1 className="font-serif text-3xl">Your account</h1>
    <p className="mt-1 text-sm text-muted">{user.email}</p>
    <AccountForm name={p?.display_name || ''} />
  </main></>);
}
