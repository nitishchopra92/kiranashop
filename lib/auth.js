/*
 * auth.js - ek hi id/password wala simple login.
 * id, password aur secret server ke environment variables me rehte hain (LOGIN_ID, LOGIN_PASSWORD,
 * AUTH_SECRET); browser tak kabhi nahi jaate. Login hone par ek signed cookie lagti hai:
 *   <payload base64url>.<HMAC-SHA256 signature base64url>
 * Web Crypto use kiya hai, isliye ye proxy.js aur API routes dono me chalta hai.
 */
export const COOKIE = 'kb_session';
export const MAX_AGE = 60 * 60 * 24 * 30; // 30 din

const enc = new TextEncoder();

function b64url(bytes) {
  let s = '';
  bytes.forEach(function (b) { s += String.fromCharCode(b); });
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); });
}
function hmacKey(secret) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export function authConfigured() {
  return !!(process.env.LOGIN_ID && process.env.LOGIN_PASSWORD && process.env.AUTH_SECRET);
}

export async function createSession(user) {
  const payload = b64url(enc.encode(JSON.stringify({ u: user, exp: Date.now() + MAX_AGE * 1000 })));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(process.env.AUTH_SECRET), enc.encode(payload)));
  return payload + '.' + b64url(sig);
}

export async function verifySession(token) {
  const secret = process.env.AUTH_SECRET;
  if (!secret || !token) return false;
  const parts = String(token).split('.');
  if (parts.length !== 2) return false;
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(parts[1]), enc.encode(parts[0]));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(fromB64url(parts[0])));
    // LOGIN_ID ya AUTH_SECRET badalne par purane saare login apne aap khatam
    return data.exp > Date.now() && data.u === process.env.LOGIN_ID;
  } catch (e) {
    return false;
  }
}

// do strings ko barabar samay me compare karo (password andaaza lagane me timing se madad na mile)
export async function safeEqual(a, b) {
  const key = await crypto.subtle.importKey('raw', crypto.getRandomValues(new Uint8Array(32)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const x = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(String(a))));
  const y = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(String(b))));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// request https par aayi hai? (Vercel jaisi hosting x-forwarded-proto bhejti hai)
export function isHttps(request) {
  const fwd = (request.headers.get('x-forwarded-proto') || '').split(',')[0].trim();
  return fwd ? fwd === 'https' : request.nextUrl.protocol === 'https:';
}

// login ke baad kahan bhejna hai: sirf apni hi site ka path, bahar ka link nahi
export function safeNext(next) {
  const n = typeof next === 'string' ? next : '';
  return n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') && !n.startsWith('/login') ? n : '/';
}
