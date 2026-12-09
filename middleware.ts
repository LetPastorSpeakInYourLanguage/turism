import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { DEFAULT_LANG, LANG_CODES } from '@/lib/i18n';
import { isValidSession, SESSION_COOKIE } from '@/lib/session';

/* Two jobs:
   1. /manage needs the admin session (except the sign-in page itself).
   2. Public pages live under /[lang]/; bare paths are redirected onto the
      visitor's preferred language. */

const PASS_THROUGH = ['/api', '/uploads', '/_next', '/favicon.ico'];

function preferredLang(request: NextRequest): string {
  const header = request.headers.get('accept-language') ?? '';
  for (const part of header.split(',')) {
    const base = part.split(';')[0].trim().split('-')[0];
    if (LANG_CODES.includes(base)) return base;
  }
  return DEFAULT_LANG;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === '/manage' || pathname.startsWith('/manage/')) {
    if (pathname === '/manage/login') return NextResponse.next();
    if (await isValidSession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = '/manage/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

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
