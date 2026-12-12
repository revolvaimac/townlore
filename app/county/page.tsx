import type { Metadata } from 'next';
import { Footer, Masthead } from '@/components/Masthead';
import { CountyExplorer } from '@/components/region/CountyExplorer';
import { getExplorerTowns } from '@/lib/explorer';
import { REGION } from '@/lib/region';

export const revalidate = 60;
export const metadata: Metadata = { title: `${REGION.name} map · townlore`, description: `An accurate map of every city and town in ${REGION.name}, Massachusetts.` };

/** The accurate, geographic county map (the home page shows the illustrated one). */
export default async function CountyPage() {
  const towns = await getExplorerTowns();
  return (
    <>
      <Masthead />
      <main><CountyExplorer towns={towns} /></main>
      <Footer />
    </>
  );
}
