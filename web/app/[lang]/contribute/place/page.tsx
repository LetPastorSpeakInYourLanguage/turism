import type { Metadata } from 'next';

import AccountMenu from '@/components/auth/AccountMenu';
import SuggestPlaceForm from '@/components/contribute/SuggestPlaceForm';
import { api } from '@/lib/api';

export const metadata: Metadata = { title: 'Suggest a place' };

export default async function ContributePlacePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const taxonomy = await api.taxonomy(lang);

  return (
    <>
      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        <a href={`/${lang}`}>← Back to the map</a>
        <AccountMenu lang={lang} />
      </header>

      <main className="page" style={{ maxWidth: 640 }}>
        <div className="section-label">Suggest a place</div>
        <h1 style={{ marginTop: 4 }}>Know somewhere we&apos;re missing?</h1>
        <p className="text-muted" style={{ maxWidth: '56ch' }}>
          A name is enough to start the record. Everything else — category, description, exactly
          where it is — can be filled in later by you or anyone else.
        </p>
        <SuggestPlaceForm lang={lang} taxonomy={taxonomy} />
      </main>
    </>
  );
}
