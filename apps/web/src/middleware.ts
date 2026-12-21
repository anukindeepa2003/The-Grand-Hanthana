import { NextResponse, type NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith('/admin')) {
    return NextResponse.next();
  }
  if (
    pathname === '/admin/login' ||
    pathname === '/admin/manifest.webmanifest'
  ) {
    return NextResponse.next();
  }

  const hasSessionCookie =
    request.cookies.has('gh_access') || request.cookies.has('gh_refresh');
  if (!hasSessionCookie) {
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
