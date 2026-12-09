import { NextResponse } from 'next/server';

import { getSite } from '@/lib/data';
import { isLang } from '@/lib/i18n';

/* The drawer's data for one published site. Cached with the rest of the
   public data and refreshed when the admin saves. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lang = new URL(request.url).searchParams.get('lang') ?? 'en';
  const site = await getSite(slug, isLang(lang) ? lang : 'en');
  if (!site) return NextResponse.json({ detail: 'Not found' }, { status: 404 });
  return NextResponse.json(site);
}
