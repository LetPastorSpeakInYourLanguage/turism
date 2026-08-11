import type { Metadata } from 'next';

import AccountMenu from '@/components/auth/AccountMenu';
import SuggestEditForm from '@/components/contribute/SuggestEditForm';
import { api, ApiError } from '@/lib/api';

export const metadata: Metadata = { title: 'Suggest an edit' };

async function loadSite(slug: string, lang: string) {
  try {
    return await api.site(slug, lang);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export default async function ContributeEditPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ site?: string }>;
}) {
  const { lang } = await params;
  const { site: slug } = await searchParams;
  const site = slug ? await loadSite(slug, lang) : null;

  return (
    <>
      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        {site ? (
          <a href={`/${lang}/sites/${site.slug}`}>← Back to {site.name}</a>
        ) : (
          <a href={`/${lang}`}>← Back to the map</a>
        )}
        <AccountMenu lang={lang} />
      </header>

      <main className="page" style={{ maxWidth: 640 }}>
        <div className="section-label">Suggest an edit</div>
        {site ? (
          <>
            <h1 style={{ marginTop: 4 }}>{site.name}</h1>
            <p className="text-muted" style={{ maxWidth: '56ch' }}>
              Corrections are reviewed before they change the page — a moderator sees exactly
              what you&apos;re proposing next to what&apos;s there now.
            </p>
            <SuggestEditForm lang={lang} site={site} />
          </>
        ) : (
          <div className="invite">
            Pick a place first, then come back here to suggest a correction.
            <div>
              <a className="btn btn-primary" href={`/${lang}`}>
                Find a place
              </a>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
