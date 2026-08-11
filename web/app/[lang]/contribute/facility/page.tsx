import type { Metadata } from 'next';

import AccountMenu from '@/components/auth/AccountMenu';
import SuggestFacilityForm from '@/components/contribute/SuggestFacilityForm';
import { api, ApiError } from '@/lib/api';

export const metadata: Metadata = { title: 'Suggest a facility' };

async function loadNear(slug: string, lang: string) {
  try {
    const site = await api.site(slug, lang);
    return { slug: site.slug, name: site.name };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export default async function ContributeFacilityPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ near?: string }>;
}) {
  const { lang } = await params;
  const { near: nearSlug } = await searchParams;

  const [taxonomy, near] = await Promise.all([
    api.taxonomy(lang),
    nearSlug ? loadNear(nearSlug, lang) : Promise.resolve(null),
  ]);

  return (
    <>
      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        {near ? (
          <a href={`/${lang}/sites/${near.slug}`}>← Back to {near.name}</a>
        ) : (
          <a href={`/${lang}`}>← Back to the map</a>
        )}
        <AccountMenu lang={lang} />
      </header>

      <main className="page" style={{ maxWidth: 640 }}>
        <div className="section-label">Suggest a facility</div>
        <h1 style={{ marginTop: 4 }}>
          {near ? `Add a facility near ${near.name}` : 'Add a hotel, clinic, or other facility'}
        </h1>
        <p className="text-muted" style={{ maxWidth: '56ch' }}>
          Hotels, restaurants, clinics, fuel stations and the like help tourists plan a trip
          around a place. Reviewed before it appears.
        </p>
        <SuggestFacilityForm lang={lang} taxonomy={taxonomy} near={near} />
      </main>
    </>
  );
}
