import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { AuthProvider } from '@/lib/auth';
import { dirFor, isLang, LANG_CODES } from '@/lib/i18n';

import '../globals.css';

/* The root layout. It lives under `[lang]` so `lang` and `dir` are known
   before `<html>` is emitted -- Arabic mirrors the whole document, and that
   cannot be bolted on client-side without a flash of the wrong direction. */

export function generateStaticParams() {
  return LANG_CODES.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_ORIGIN ?? 'http://localhost:3000'),
  title: {
    default: 'East Shewa — tourist attractions of the Rift Valley',
    template: '%s · East Shewa',
  },
  description:
    'Crater lakes, caves, volcanoes and island monasteries across East Shewa Zone, Oromia, Ethiopia.',
};

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();

  return (
    <html lang={lang} dir={dirFor(lang)}>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
