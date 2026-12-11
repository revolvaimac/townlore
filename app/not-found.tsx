import Link from 'next/link';
import { Masthead } from '@/components/Masthead';
export default function NotFound() {
  return (<><Masthead /><main className="mx-auto max-w-xl px-4 py-24 text-center"><h1 className="font-serif text-4xl">This page isn&apos;t on the map.</h1><p className="mt-3 text-muted">It may have moved or not be published yet.</p><Link href="/" className="btn-primary mt-6">Back to townlore</Link></main></>);
}
