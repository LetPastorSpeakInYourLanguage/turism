import { NextResponse } from 'next/server';

import { getZoneWoredas } from '@/lib/data';
import { isLang } from '@/lib/i18n';

/* The woreda outlines of one zone, drawn when a visitor picks that zone. */
export async function GET(request: Request, { params }: { params: Promise<{ pcode: string }> }) {
  const { pcode } = await params;
  if (!/^ET04\d\d$/.test(pcode)) return NextResponse.json({ error: 'Unknown zone' }, { status: 404 });
  const lang = new URL(request.url).searchParams.get('lang') ?? 'en';
  const data = await getZoneWoredas(pcode, isLang(lang) ? lang : 'en');
  return NextResponse.json(data, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' } });
}
