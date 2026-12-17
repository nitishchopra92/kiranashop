/*
 * GitHub Pages ke liye static build: out/ folder banata hai.
 *   npm run build:pages                       -> base path BASE_PATH env se (GitHub Action deta hai)
 *   BASE_PATH=/kiranashop npm run build:pages -> local test
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');

const env = Object.assign({}, process.env, { STATIC_EXPORT: '1' });
console.log('Static build (login band), base path: "' + (env.BASE_PATH || '') + '"');
const r = spawnSync(process.execPath, [nextBin, 'build'], { stdio: 'inherit', env: env });
if (r.status !== 0) process.exit(r.status || 1);

// .nojekyll ke bina GitHub Pages "_next" folder ki files nahi dikhata
writeFileSync('out/.nojekyll', '');
console.log('Tayyar: out/ folder GitHub Pages par daalne layak hai.');
