import ExploreClient from '@/components/explore/ExploreClient';
import { api } from '@/lib/api';

/* Explore.

   The map is client-only (MapLibre needs `window`), but the data it draws
   is fetched here on the server. That means the first paint already has
   the markers, the chips already carry their counts, and there is no
   spinner-then-pop on arrival. */

export const revalidate = 300;

export default async function ExplorePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  const [basemap, taxonomy, strings, features, results] = await Promise.all([
    api.basemap(),
    api.taxonomy(lang),
    api.strings(lang),
    api.siteFeatures({ lang }),
    api.searchSites({ lang }),
  ]);

  return (
    <ExploreClient
      lang={lang}
      basemap={basemap}
      taxonomy={taxonomy}
      strings={strings.strings}
      initialFeatures={features.features}
      initialResults={results.results}
    />
  );
}
