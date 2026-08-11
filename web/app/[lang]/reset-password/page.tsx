import type { Metadata } from 'next';

import ResetPasswordClient from '@/components/auth/ResetPasswordClient';

export const metadata: Metadata = { title: 'Reset your password' };

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>;
  searchParams: Promise<{ uid?: string; token?: string }>;
}) {
  const { lang } = await params;
  const { uid, token } = await searchParams;

  return (
    <>
      <header className="nav">
        <a className="nav-brand" href={`/${lang}`}>
          East Shewa
        </a>
        <a href={`/${lang}`}>← Back to the map</a>
      </header>

      <main className="page" style={{ maxWidth: 520 }}>
        <div className="section-label">Reset your password</div>
        <ResetPasswordClient lang={lang} uid={uid ?? null} token={token ?? null} />
      </main>
    </>
  );
}
