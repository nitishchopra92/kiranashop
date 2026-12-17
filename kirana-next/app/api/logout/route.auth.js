import { NextResponse } from 'next/server';
import { COOKIE, isHttps } from '@/lib/auth';

export async function POST(request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, '', {
    httpOnly: true,
    secure: isHttps(request),
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
  return res;
}
