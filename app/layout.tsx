import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import { SITE_URL } from '@/lib/site';
import './globals.css';

const serif = Source_Serif_4({ subsets: ['latin'], variable: '--font-serif', display: 'swap' });
const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: 'townlore · Every place has a story', template: '%s · townlore' },
  description: 'A living atlas of local stories, curated by people who know their towns best. Powered by revolv.',
  openGraph: { siteName: 'townlore', type: 'website' },
};
export const viewport: Viewport = { themeColor: '#F7F3EA', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
