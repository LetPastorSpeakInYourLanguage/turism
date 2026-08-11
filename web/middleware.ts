import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { DEFAULT_LANG, LANG_CODES } from '@/lib/i18n';

/* Every page lives under `/[lang]/`, which lets `app/[lang]/layout.tsx` be
   the root layout and set `lang`/`dir` on `<html>` per request. This
   redirects the bare paths onto a language, preferring what the browser
   asks for over the default. */

const PASS_THROUGH = ['/api', '/media', '/manage', '/admin', '/_next', '/favicon.ico'];

function preferredLang(request: NextRequest): string {
  const header = request.headers.get('accept-language') ?? '';
  for (const part of header.split(',')) {
    const tag = part.split(';')[0].trim();
    if (LANG_CODES.includes(tag as never)) return tag;
    const base = tag.split('-')[0];
    const match = LANG_CODES.find((code) => code.split('-')[0] === base);
    if (match) return match;
  }
  return DEFAULT_LANG;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PASS_THROUGH.some((prefix) => pathname.startsWith(prefix))) return NextResponse.next();
  if (LANG_CODES.some((code) => pathname === `/${code}` || pathname.startsWith(`/${code}/`))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${preferredLang(request)}${pathname === '/' ? '' : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
