import type { Metadata } from 'next';

import VerifyEmailClient from '@/components/auth/VerifyEmailClient';

export const metadata: Metadata = { title: 'Confirm your email' };

export default async function VerifyEmailPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { lang } = await params;
  const { token } = await searchParams;

  return (
    <>
      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        <a href={`/${lang}`}>← Back to the map</a>
      </header>

      <main className="page" style={{ maxWidth: 520 }}>
        <div className="section-label">Confirm your email</div>
        <VerifyEmailClient lang={lang} token={token ?? null} />
      </main>
    </>
  );
}
