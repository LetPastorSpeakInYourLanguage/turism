import type { Metadata } from 'next';

import AccountMenu from '@/components/auth/AccountMenu';
import PhotoUploadForm from '@/components/contribute/PhotoUploadForm';
import { api, ApiError } from '@/lib/api';

export const metadata: Metadata = { title: 'Add photos' };

async function loadSite(slug: string, lang: string) {
  try {
    return await api.site(slug, lang);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export default async function ContributePhotoPage({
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
        <div className="section-label">Add photos</div>
        {site ? (
          <>
            <h1 style={{ marginTop: 4 }}>{site.name}</h1>
            <p className="text-muted" style={{ maxWidth: '56ch' }}>
              Your photos join the gallery once a moderator has looked at them.
            </p>
            <PhotoUploadForm lang={lang} site={{ slug: site.slug, name: site.name }} />
          </>
        ) : (
          <div className="invite">
            Pick a place first, then come back here to add its photos.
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
