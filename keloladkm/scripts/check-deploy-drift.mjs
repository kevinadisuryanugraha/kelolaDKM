/**
 * Deploy drift check — proves whether the deployed site matches this commit.
 *
 * Why this exists: on 15 Des 2026 the repo was green (152 + 71 tests, CI ✓)
 * while the live site still shipped a build from before 14 Des. Every fix in
 * between — honest write claims, the UU PDP privacy page, verified payment
 * wording — was invisible to jamaah because Cloudflare Pages is deployed by
 * manual upload. Tests cannot see that; this script can.
 *
 * Two independent signals, both cheap and server-side (immune to browser
 * cache and to the PWA service worker):
 *   1. bundle hash   — `dist/index.html` asset vs the asset the live site links
 *   2. route parity  — every prerendered route in `dist/sitemap.xml` must
 *                      answer 200 on the live site
 *
 * Usage:
 *   npm run build && node scripts/check-deploy-drift.mjs
 *   SITE=https://keloladkm.pages.dev node scripts/check-deploy-drift.mjs
 *
 * Exit code 1 when the deployment is behind, so CI turns red instead of the
 * drift living in someone's memory.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const SITE = (process.env.SITE || 'https://keloladkm.pages.dev').replace(/\/$/, '');
const ORIGIN = new URL(SITE).origin;

const fail = (message) => {
  console.error(`\n[deploy-drift] GAGAL: ${message}`);
  process.exit(1);
};

const assetOf = (html) => {
  const match = html.match(/assets\/index-[A-Za-z0-9_-]+\.js/);
  return match ? match[0] : null;
};

const distIndex = path.join(dist, 'index.html');
if (!fs.existsSync(distIndex)) {
  fail('dist/index.html tidak ada — jalankan `npm run build` lebih dulu.');
}

const localAsset = assetOf(fs.readFileSync(distIndex, 'utf8'));
if (!localAsset) fail('tidak menemukan asset index-*.js di dist/index.html.');

const get = async (url) => {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(15000) });
  return { status: res.status, text: await res.text() };
};

const live = await get(`${SITE}/`);
if (live.status !== 200) fail(`${SITE}/ menjawab ${live.status}, bukan 200.`);

const liveAsset = assetOf(live.text);
const rows = [];
const problems = [];

if (!liveAsset) {
  problems.push('halaman live tidak mereferensikan asset index-*.js');
} else if (liveAsset !== localAsset) {
  problems.push(`bundle beda — lokal ${localAsset}, live ${liveAsset}`);
}
rows.push(`bundle lokal : ${localAsset}`);
rows.push(`bundle live  : ${liveAsset ?? '(tidak ada)'}`);

// SPA entry: `/dashboard` must serve the shell, not bounce to the home page.
// A 308 there came from rewriting to `/index.html`, which Pages canonicalises
// to `/`; the fix was to rewrite to `/` directly. This check keeps it fixed.
try {
  const dashboard = await fetch(`${SITE}/dashboard`, {
    redirect: 'manual',
    signal: AbortSignal.timeout(15000),
  });
  if (dashboard.status !== 200) {
    problems.push(`/dashboard — HTTP ${dashboard.status} (harus 200, bukan redirect)`);
  } else {
    rows.push('dashboard    : 200 (shell SPA)');
  }
} catch (error) {
  problems.push(`/dashboard — request gagal: ${error?.message || error}`);
}

// Route parity: every prerendered route must answer 200 with its own <title>.
const sitemap = path.join(dist, 'sitemap.xml');
if (fs.existsSync(sitemap)) {
  const routes = [...fs.readFileSync(sitemap, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => m[1])
    .map((loc) => (loc.startsWith(ORIGIN) ? loc.slice(ORIGIN.length) || '/' : null))
    .filter((route) => route !== null);

  for (const route of routes) {
    const url = `${SITE}${route === '/' ? '/' : route}`;
    let result;
    try {
      result = await get(url);
    } catch (error) {
      problems.push(`${route} — request gagal: ${error?.message || error}`);
      continue;
    }
    if (result.status !== 200) {
      problems.push(`${route} — HTTP ${result.status}`);
      continue;
    }
    const localHtml = path.join(dist, `${route === '/' ? 'index' : route.replace(/^\//, '')}.html`);
    if (fs.existsSync(localHtml)) {
      const titleOf = (html) => (html.match(/<title>([^<]*)<\/title>/) || [, ''])[1];
      const localTitle = titleOf(fs.readFileSync(localHtml, 'utf8'));
      const liveTitle = titleOf(result.text);
      if (localTitle && liveTitle && localTitle !== liveTitle) {
        problems.push(`${route} — <title> live masih versi lama ("${liveTitle}")`);
      }
    }
  }
  rows.push(`rute diperiksa: ${routes.length}`);
} else {
  rows.push('sitemap.xml tidak ada — pemeriksaan rute dilewati');
}

console.log(`[deploy-drift] target ${SITE}`);
rows.forEach((row) => console.log(`  ${row}`));

if (problems.length) {
  console.error('\n[deploy-drift] Deployment tertinggal dari commit ini:');
  problems.slice(0, 20).forEach((problem) => console.error(`  - ${problem}`));
  if (problems.length > 20) console.error(`  … dan ${problems.length - 20} temuan lain`);
  console.error('\n[deploy-drift] Deploy build ini ke Cloudflare Pages, lalu jalankan ulang.');
  process.exit(1);
}

console.log('\n[deploy-drift] OK — live sama dengan build ini.');
