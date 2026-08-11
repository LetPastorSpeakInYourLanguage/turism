import type { Metadata } from 'next';

import AccountMenu from '@/components/auth/AccountMenu';
import MyContributionsClient from '@/components/contribute/MyContributionsClient';

export const metadata: Metadata = { title: 'My contributions' };

export default async function MyContributionsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;

  return (
    <>
      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        <a href={`/${lang}`}>← Back to the map</a>
        <AccountMenu lang={lang} />
      </header>

      <main className="page" style={{ maxWidth: 780 }}>
        <MyContributionsClient lang={lang} />
      </main>
    </>
  );
}
