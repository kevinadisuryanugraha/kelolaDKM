/**
 * Production smoke test.
 *
 * Unit tests are green even when the deployment is dead (that is exactly how
 * the site shipped with a hardcoded balance). This script checks the deployed
 * site and API the way a browser would, and exits non-zero when reality does
 * not match.
 *
 * Usage:
 *   node scripts/smoke-prod.mjs
 *   SITE=https://keloladkm.pages.dev API=https://api.example.com/api node scripts/smoke-prod.mjs
 */
const SITE = (process.env.SITE || 'https://keloladkm.pages.dev').replace(/\/$/, '');
const API = (process.env.API || process.env.VITE_API_URL || 'https://keloladkm.masjidnuruliman-pejaten.or.id/api').replace(/\/$/, '');
const ORIGIN = new URL(SITE).origin;

const results = [];
const record = (name, ok, detail) => results.push({ name, ok, detail });
/**
 * A local static server cannot reproduce Cloudflare `_headers`, so header and
 * canonical assertions are informational there instead of false failures.
 */
const LOCAL_TARGET = /^https?:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(SITE);
/**
 * CI builds the bundle locally but has no live API. Set SMOKE_SKIP_API=1 to
 * grade only the static site instead of failing on an unreachable host.
 */
const SKIP_API = process.env.SMOKE_SKIP_API === '1';
const skip = (name, detail) => results.push({ name, ok: true, skip: true, detail });

const timeout = (ms = 12000) => AbortSignal.timeout?.(ms) ?? AbortSignal.timeout(ms);

async function get(url, init = {}) {
  const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(12000), ...init });
  const text = await res.text();
  return { res, text };
}

function guard(name, fn) {
  return fn().catch((err) => record(name, false, `request failed: ${err?.message || err}`));
}

// ── Frontend ──────────────────────────────────────────────────────────────
await guard('site reachable', async () => {
  const { res, text } = await get(SITE);
  record('site reachable', res.ok && text.includes('<div id="root">'), `HTTP ${res.status}`);
});

await guard('security headers', async () => {
  const { res } = await get(SITE);
  const csp = res.headers.get('content-security-policy');
  const hsts = res.headers.get('strict-transport-security');
  const perms = res.headers.get('permissions-policy');
  const nosniff = res.headers.get('x-content-type-options');
  if (LOCAL_TARGET) {
    skip('header: CSP', 'skipped — local server does not apply public/_headers');
    skip('header: HSTS', 'skipped — local server does not apply public/_headers');
    skip('header: Permissions-Policy', 'skipped — local server does not apply public/_headers');
    skip('header: nosniff', 'skipped — local server does not apply public/_headers');
    return;
  }
  record('header: CSP', Boolean(csp), csp ? 'present' : 'missing — XSS has no second line of defence');
  record('header: HSTS', Boolean(hsts), hsts ? 'present' : 'missing — HTTPS not pinned');
  record('header: Permissions-Policy', Boolean(perms), perms ? 'present' : 'missing');
  record('header: nosniff', nosniff === 'nosniff', String(nosniff));
  if (csp) {
    record('CSP blocks inline object/base', /object-src 'none'/.test(csp), 'object-src / base-uri');
    record('CSP frame-ancestors set', /frame-ancestors/.test(csp), 'clickjacking guard');
    record('CSP connect-src covers API', csp.includes(new URL(API).origin), new URL(API).origin);
  }
});

await guard('robots.txt is real', async () => {
  const { res, text } = await get(`${SITE}/robots.txt`);
  const isHtml = text.trimStart().startsWith('<!doctype html');
  record('robots.txt is real', res.ok && !isHtml && /sitemap:/i.test(text), isHtml ? 'served the SPA shell' : `HTTP ${res.status}`);
});

await guard('sitemap.xml is real', async () => {
  const { res, text } = await get(`${SITE}/sitemap.xml`);
  const isHtml = text.trimStart().startsWith('<!doctype html');
  record('sitemap.xml is real', res.ok && !isHtml && text.includes('<urlset'), isHtml ? 'served the SPA shell' : `HTTP ${res.status}`);
});

await guard('canonical is not a dead domain', async () => {
  const { text } = await get(SITE);
  const match = text.match(/<link rel="canonical" href="([^"]+)"/i);
  const href = match?.[1] || '';
  const expected = process.env.EXPECTED_CANONICAL?.replace(/\/$/, '') || ORIGIN;
  record('canonical points at the expected host', href.replace(/\/$/, '') === expected, href || 'no canonical tag');
});

await guard('route metadata is prerendered', async () => {
  const home = await get(SITE);
  const route = await get(`${SITE}/jadwal-sholat`);
  const homeTitle = home.text.match(/<title>([^<]*)<\/title>/i)?.[1] || '';
  const routeTitle = route.text.match(/<title>([^<]*)<\/title>/i)?.[1] || '';
  const canonical = route.text.match(/<link rel="canonical" href="([^"]+)"/i)?.[1] || '';
  record('route has its own title', Boolean(routeTitle) && routeTitle !== homeTitle, routeTitle || 'missing');
  record('route canonical is self-referential', canonical.endsWith('/jadwal-sholat'), canonical || 'missing');
  record('no-JS fallback present', route.text.includes('<noscript'), 'noscript block');
});

await guard('home ships structured data', async () => {
  const { text } = await get(SITE);
  record('Mosque JSON-LD present', text.includes('application/ld+json') && text.includes('"@type":"Mosque"'), 'schema.org');
});

await guard('private routes are noindex', async () => {
  const { text } = await get(`${SITE}/login`);
  record('/login is noindex', /<meta name="robots" content="noindex/i.test(text), 'robots meta');
});

await guard('no-JS readers get real content', async () => {
  const { text } = await get(`${SITE}/jadwal-sholat`);
  const hasTable = /<table[^>]*>[\s\S]*Subuh[\s\S]*Isya[\s\S]*<\/table>/i.test(text);
  const hasMethod = /Kemenag RI|Sudut Subuh/i.test(text);
  record('prayer times exist without JavaScript', hasTable, 'calculated table in noscript');
  record('prayer method is disclosed', hasMethod, 'Kemenag method note');

  const home = await get(SITE);
  record(
    'home ships address and contact',
    /Pejaten Timur/.test(home.text) && /781-4920/.test(home.text),
    'address + phone in noscript',
  );
  // Guard against the old failure mode: fake figures baked into static HTML.
  record('no fake balance in static HTML', !/9[.,]?108[.,]?454/.test(home.text), 'Rp 9.108.454 absent');
});

await guard('payment pages match the official accounts', async () => {
  const { text } = await get(`${SITE}/donasi`);
  // These literals lived in DonationPublicPage/ZakatCalculatorPage and pointed
  // at accounts nobody had verified. They must never ship again.
  const banned = ['718-293-8472', '101-008-9921', 'ID1024398291048', '081298765432'];
  const found = banned.filter((literal) => text.includes(literal));
  record('no unverified account or WhatsApp number', found.length === 0, found.length ? found.join(', ') : 'banned literals absent');
  record(
    'QRIS is not advertised without a payment code',
    !/Scan QRIS/i.test(text) && /711-2233-445/.test(text),
    'no QRIS scan claim, official BSI account listed',
  );
});

await guard('transaction steps are pages, not overlays', async () => {
  // These three used to be modals. They are routes now, so each one must
  // answer 200 on its own URL, stay out of the index, and stay out of the
  // sitemap while still serving a prerendered shell.
  const steps = ['/donasi/bayar', '/zakat/bayar', '/unduh'];
  for (const route of steps) {
    const { res, text } = await get(`${SITE}${route}`);
    record(`${route} is a real page`, res.ok && text.includes('<div id="root">'), `HTTP ${res.status}`);
    record(`${route} is noindex`, /<meta name="robots" content="noindex/i.test(text), 'robots meta');
  }

  const { text: sitemap } = await get(`${SITE}/sitemap.xml`);
  const listed = steps.filter((route) => sitemap.includes(`${ORIGIN}${route}<`));
  record('transaction steps stay out of the sitemap', listed.length === 0, listed.join(', ') || 'absent');
});

await guard('unknown URLs are real 404s', async () => {
  const { res, text } = await get(`${SITE}/route-yang-tidak-ada`);
  record('unknown path answers 404', res.status === 404, `HTTP ${res.status}`);
  record(
    '404 page explains itself',
    /Halaman tidak ditemukan/.test(text) && /noindex/.test(text),
    'title + noindex present',
  );
});

await guard('service worker cannot serve a stale app', async () => {
  const { res, text } = await get(`${SITE}/sw.js`);
  record('service worker is served', res.ok && !text.trimStart().startsWith('<!doctype html'), `HTTP ${res.status}`);
  record('outdated precaches are dropped', /cleanupOutdatedCaches/.test(text), 'workbox cleanup enabled');
  record('navigation resolves to the precached shell', /createHandlerBoundToURL/.test(text), 'navigate fallback');
  record('API responses never enter the SW cache', !/api-cache/.test(text), 'no api runtime cache');
});

await guard('social preview image is absolute', async () => {
  const { text } = await get(SITE);
  const og = text.match(/<meta property="og:image" content="([^"]+)"/i)?.[1] || '';
  const expected = process.env.EXPECTED_CANONICAL?.replace(/\/$/, '') || ORIGIN;
  record('og:image points at the deploy host', og.startsWith(expected), og || 'missing');
});

// ── API ───────────────────────────────────────────────────────────────────
const apiGuard = async (name, fn) => {
  if (SKIP_API) {
    skip(name, 'skipped — SMOKE_SKIP_API=1');
    return;
  }
  await guard(name, fn);
};

await apiGuard('API health endpoint', async () => {
  const base = API.replace(/\/api$/, '');
  const res = await fetch(`${base}/up`, { signal: AbortSignal.timeout(12000) });
  record('API health endpoint', res.ok, `HTTP ${res.status} ${base}/up`);
});

await apiGuard('CORS preflight allows the site origin', async () => {
  const res = await fetch(`${API}/login`, {
    method: 'OPTIONS',
    headers: {
      Origin: ORIGIN,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'content-type,x-xsrf-token',
    },
    signal: AbortSignal.timeout(12000),
  });
  const allow = res.headers.get('access-control-allow-origin');
  const creds = res.headers.get('access-control-allow-credentials');
  record('CORS allows site origin', allow === ORIGIN, `allow-origin: ${allow}`);
  record('CORS allows credentials', creds === 'true', `allow-credentials: ${creds}`);
  record('CORS allows CSRF header', (res.headers.get('access-control-allow-headers') || '').toLowerCase().includes('x-xsrf-token'), res.headers.get('access-control-allow-headers') || 'none');
});

await apiGuard('public financial data', async () => {
  const { res, text } = await get(`${API}/financial-transactions/public`, { headers: { Origin: ORIGIN } });
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { /* not json */ }
  record('public transactions endpoint', res.ok && Array.isArray(parsed?.data), `HTTP ${res.status}`);
});

await apiGuard('session token is not exposed in the login body', async () => {
  const { res, text } = await get(`${API}/login`, { headers: { Origin: ORIGIN } });
  record('GET /api/login rejects unauthenticated', res.status === 401, `HTTP ${res.status}`);
  record('login never returns a token in JSON', !/"token"\s*:/.test(text), 'body inspected');
});

await apiGuard('CSRF double-submit is enforced', async () => {
  const res = await fetch(`${API}/logout`, {
    method: 'POST',
    headers: { Origin: ORIGIN, Cookie: 'dkm_session=smoke-invalid-token' },
    signal: AbortSignal.timeout(12000),
  });
  const body = await res.text();
  record('cookie-authenticated write needs X-XSRF-TOKEN', res.status === 419, `HTTP ${res.status} ${body.slice(0, 80)}`);
});

// ── Report ────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.ok);
console.log(`\nSmoke: ${SITE}  →  ${API}\n`);
for (const r of results) {
  const tag = r.skip ? 'SKIP' : r.ok ? 'PASS' : 'FAIL';
  console.log(`${tag}  ${r.name.padEnd(42)} ${r.detail}`);
}
const graded = results.filter((r) => !r.skip);
console.log(
  `\n${graded.length - failed.length}/${graded.length} checks passed${
    results.length > graded.length ? ` (${results.length - graded.length} skipped)` : ''
  }.`,
);

if (failed.length) {
  console.log('\nDeployment is not ready. Failing checks:');
  for (const r of failed) console.log(` - ${r.name}: ${r.detail}`);
  process.exit(1);
}
