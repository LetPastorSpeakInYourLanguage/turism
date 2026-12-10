import ExploreClient from '@/components/explore/ExploreClient';
import { getBasemap, getFacilities, getSiteCards, getTaxonomy } from '@/lib/data';
import { stringsFor } from '@/lib/strings';

/* Explore. The map is client-only, but its data is read here on the server,
   so the first paint already has the markers and the chip counts. */

export default async function ExplorePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const [basemap, taxonomy, cards, services] = await Promise.all([
    getBasemap(lang), getTaxonomy(lang), getSiteCards(lang), getFacilities(lang),
  ]);

  return (
    <ExploreClient
      lang={lang}
      basemap={basemap}
      taxonomy={taxonomy}
      strings={stringsFor(lang)}
      cards={cards}
      facilities={services.pins}
      facilityTypes={services.types}
    />
  );
}
