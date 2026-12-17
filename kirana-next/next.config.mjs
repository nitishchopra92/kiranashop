/*
 * Do tarah ka build:
 *
 *   npm run build         -> server wala build (Vercel). Login chalta hai.
 *   npm run build:pages   -> GitHub Pages ke liye static files (out/ folder). Login band.
 *
 * Login ki saari files ".auth.js" par khatam hoti hain (proxy.auth.js, app/login/page.auth.js,
 * app/api/.../route.auth.js, app/(app)/layout.auth.js). GitHub Pages par server nahi hota, isliye
 * static build me ye files chhod di jaati hain. Login wapas chahiye to Vercel par normal build chalao;
 * kuch badalna nahi padta.
 */
const STATIC = process.env.STATIC_EXPORT === '1';
// GitHub Pages par app https://<user>.github.io/<repo>/ par khulti hai, isliye "/<repo>" base path
const BASE_PATH = STATIC ? (process.env.BASE_PATH || '') : '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  pageExtensions: STATIC ? ['js', 'jsx'] : ['js', 'jsx', 'auth.js'],
  env: {
    NEXT_PUBLIC_LOGIN_ENABLED: STATIC ? '0' : '1'
  },
  // `npm run dev` ko phone se ghar ke WiFi wale IP (jaise http://192.168.1.5:3000) par kholne do.
  // Iske bina dev server page ki JavaScript rok deta hai aur login atak jaata hai.
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*']
};

if (STATIC) {
  nextConfig.output = 'export';
  nextConfig.basePath = BASE_PATH;
  nextConfig.trailingSlash = true; // /menu -> menu/index.html, GitHub Pages par seedha khule
  nextConfig.images = { unoptimized: true };
}

export default nextConfig;
