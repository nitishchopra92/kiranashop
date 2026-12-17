/*
 * proxy.js - har request se pehle chalta hai (Next.js 16 me "middleware" ka naya naam).
 * Bina login ke koi page ya API nahi khulti; seedha /login par bhej deta hai.
 * Pakki jaanch app/(app)/layout.js me bhi dobara hoti hai.
 */
import { NextResponse } from 'next/server';
import { COOKIE, verifySession } from '@/lib/auth';

export async function proxy(request) {
  const { pathname, search } = request.nextUrl;
  const loggedIn = await verifySession(request.cookies.get(COOKIE)?.value);

  if (pathname === '/api/login') return NextResponse.next();

  if (pathname === '/login') {
    return loggedIn ? NextResponse.redirect(new URL('/', request.url)) : NextResponse.next();
  }

  if (!loggedIn) {
    if (pathname.startsWith('/api/')) {
      return NextResponse.json({ error: 'Pehle login karo.' }, { status: 401 });
    }
    const url = new URL('/login', request.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Next.js ki apni static files (JS, CSS) aur favicon chhod ke sab par
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)']
};
