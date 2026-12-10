import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { isLang, LANG_CODES } from '@/lib/i18n';

import '../globals.css';

/* The public root layout. It lives under `[lang]` so `<html lang>` is right
   from the first byte. The admin has its own root layout under /manage. */

export function generateStaticParams() {
  return LANG_CODES.map((lang) => ({ lang }));
}

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_ORIGIN ?? 'http://localhost:3000'),
  title: {
    default: 'Oromia Tourism Geoportal: tourist attractions across Oromia',
    template: '%s · Oromia Tourism Geoportal',
  },
  description:
    'Lakes, caves, mountains, hot springs and heritage sites across the zones of Oromia, Ethiopia, with hotels, fuel and services nearby.',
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
    <html lang={lang}>
      <head>
        {/* Open the connection to the imagery server while the page loads,
            so the first satellite tiles don't wait for DNS and TLS. */}
        <link rel="preconnect" href="https://server.arcgisonline.com" crossOrigin="" />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
