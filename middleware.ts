import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const locales = ['ko', 'en'];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // /admin 은 언어 리다이렉트 대상이 아니다 — app/admin/layout.tsx 가 자체 루트 레이아웃을 가진다.
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/admin') ||
    pathname.startsWith('/images') ||
    pathname === '/icon' ||
    pathname === '/apple-icon' ||
    pathname === '/favicon.ico' ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  const pathnameHasLocale = locales.some(
    (locale) => pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`
  );

  if (pathnameHasLocale) return NextResponse.next();

  const acceptLanguage = request.headers.get('accept-language') || '';
  const preferredLocale = acceptLanguage.toLowerCase().includes('ko') ? 'ko' : 'en';

  request.nextUrl.pathname = `/${preferredLocale}${pathname}`;
  return NextResponse.redirect(request.nextUrl);
}

export const config = {
  // 언어가 없는 경로만 리다이렉트한다. 정적 파일·이미지 메타데이터 라우트는 건드리지 않는다.
  matcher: [
    '/((?!api|admin|_next/static|_next/image|images|icon|apple-icon|favicon\\.ico|sitemap\\.xml|robots\\.txt).*)',
  ],
};
