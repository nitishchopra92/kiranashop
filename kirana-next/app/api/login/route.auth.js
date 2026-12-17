import { NextResponse } from 'next/server';
import { COOKIE, MAX_AGE, authConfigured, createSession, safeEqual, safeNext, isHttps } from '@/lib/auth';

/*
 * Do tarah se login aata hai:
 *  1. Login page ki JavaScript se (JSON)        -> JSON jawab
 *  2. Seedha form submit (JavaScript na chale) -> /login ya app par redirect
 */
export async function POST(request) {
  const isForm = !(request.headers.get('content-type') || '').includes('application/json');

  let id = '', password = '', next = '/';
  try {
    if (isForm) {
      const fd = await request.formData();
      id = String(fd.get('id') || '');
      password = String(fd.get('password') || '');
      next = safeNext(String(fd.get('next') || ''));
    } else {
      const body = await request.json();
      id = String(body.id || '');
      password = String(body.password || '');
    }
  } catch (e) { /* khali / kharab body: neeche galat maana jayega */ }
  id = id.trim();

  // redirect me sirf path (jaise /login?error=wrong): browser usi address par rahe jis par hai.
  // Poora URL banane par server kabhi "localhost" likh deta hai, jo phone par galat jagah le jata.
  function goTo(path) {
    return new NextResponse(null, { status: 303, headers: { Location: path } });
  }

  function fail(status, msg, code) {
    if (!isForm) return NextResponse.json({ error: msg }, { status: status });
    const qs = new URLSearchParams({ error: code });
    if (next !== '/') qs.set('next', next);
    return goTo('/login?' + qs.toString());
  }

  if (!authConfigured()) {
    return fail(500, 'Server par LOGIN_ID, LOGIN_PASSWORD aur AUTH_SECRET set nahi hain.', 'config');
  }

  const idOk = await safeEqual(id, process.env.LOGIN_ID);
  const pwOk = await safeEqual(password, process.env.LOGIN_PASSWORD);
  if (!(idOk && pwOk)) {
    // galat password par thoda ruko, taaki tez-tez andaaze lagana mushkil ho
    await new Promise(function (r) { setTimeout(r, 700); });
    return fail(401, 'ID ya password galat hai.', 'wrong');
  }

  const res = isForm ? goTo(next) : NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await createSession(process.env.LOGIN_ID), {
    httpOnly: true,
    // https link par "Secure" cookie; ghar ke WiFi ke http link (192.168...) par bhi login chale
    secure: isHttps(request),
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE
  });
  return res;
}
