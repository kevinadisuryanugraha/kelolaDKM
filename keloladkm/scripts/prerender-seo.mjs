/**
 * Post-build SEO pass.
 *
 * The SPA shipped one index.html for every route: /robots.txt and /sitemap.xml
 * were answered with the app shell, and every page shared the home title,
 * description and canonical. Search engines and link previews had nothing
 * route-specific to read.
 *
 * This script writes a real HTML document per canonical public route (same
 * bundle, different head) plus robots.txt and sitemap.xml. React still renders
 * the page, but the first response now carries route-specific metadata **and**
 * a readable `<noscript>` document (real copy from `src/lib/routeContent.ts`,
 * plus today's calculated prayer times) instead of an empty `<div id="root">`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const SITE = (process.env.VITE_SITE_URL || 'https://keloladkm.pages.dev').replace(/\/$/, '');

const indexPath = path.join(dist, 'index.html');
if (!fs.existsSync(indexPath)) {
  console.error('[seo] dist/index.html not found — run `vite build` first.');
  process.exit(1);
}
const template = fs.readFileSync(indexPath, 'utf8');

const { SUB_TO_PATH, SECTION_META, NON_INDEXABLE_PATHS } = await import(
  pathToFileURL(path.join(root, 'src/lib/routes.ts')).href,
);
const { ROUTE_CONTENT } = await import(pathToFileURL(path.join(root, 'src/lib/routeContent.ts')).href);
const { getTodayPrayerTimes, PRAYER_LOCATION, PRAYER_METHOD_LABEL } = await import(
  pathToFileURL(path.join(root, 'src/utils/prayerTimes.ts')).href,
);

/**
 * Routes excluded from the sitemap and from the no-JS navigation block:
 * auth, private dashboard, and the transient transaction steps (a checkout or
 * export preview page has no content until the visitor brings data to it).
 * The set itself lives in src/lib/routes.ts so the app and this script agree.
 */
const PRIVATE_PATHS = NON_INDEXABLE_PATHS;

const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/**
 * No-JS / crawler fallback. React still renders the page, but the first
 * response now carries the route heading, its summary and links to every
 * public page instead of an empty `<div id="root">`.
 */
/**
 * No-JS / crawler fallback. Real sentences, not a stub: a reader with
 * JavaScript disabled (or a crawler that does not execute it) still learns the
 * address, the zakat rules, the FAQ answers and today's prayer times.
 */
const prayerRows = (() => {
  try {
    const now = new Date();
    return {
      date: new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(now),
      rows: getTodayPrayerTimes(now).map((item) => [item.name, item.time]),
    };
  } catch (error) {
    return null;
  }
})();

const buildPrayerTable = () => {
  if (!prayerRows) return '';
  const rows = prayerRows.rows
    .map(
      ([name, time]) =>
        `<tr><th scope="row" style="text-align:left;padding:.25rem 1rem .25rem 0">${escapeHtml(name)}</th><td style="padding:.25rem 0">${escapeHtml(time)}</td></tr>`,
    )
    .join('');
  return `<h2 style="font-size:1.05rem;margin:1.5rem 0 .5rem">Jadwal sholat ${escapeHtml(prayerRows.date)}</h2>
<p style="margin:0 0 .5rem;font-size:.9rem;color:#45556c">${escapeHtml(PRAYER_LOCATION.name)} — ${escapeHtml(PRAYER_METHOD_LABEL)}</p>
<table style="border-collapse:collapse;font-size:.95rem">${rows}</table>
<p style="margin:.5rem 0 0;font-size:.85rem;color:#45556c">Waktu dihitung di perangkat jamaah, bukan dari tabel statis.</p>`;
};

const buildFallback = ({ route, title, description, links, isHome }) => {
  const nav = links
    .map(([label, href]) => `<li><a href="${href}">${escapeHtml(label)}</a></li>`)
    .join('');

  const content = ROUTE_CONTENT[route];
  const sections = (content?.sections || [])
    .map((section) => {
      const paragraphs = (section.paragraphs || [])
        .map((text) => `<p style="margin:0 0 .75rem;line-height:1.65">${escapeHtml(text)}</p>`)
        .join('');
      const items = section.items
        ? `<ul style="margin:0 0 .75rem;padding-left:1.25rem;line-height:1.7">${section.items
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join('')}</ul>`
        : '';
      return `<h2 style="font-size:1.05rem;margin:1.5rem 0 .5rem">${escapeHtml(section.heading)}</h2>${paragraphs}${items}`;
    })
    .join('\n');

  const showPrayer = route === '/' || route === '/jadwal-sholat';

  const schema = isHome
    ? `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Mosque',
        name: 'Masjid Jami Nurul Iman Pejaten',
        alternateName: 'KelolaDKM',
        url: SITE,
        description,
        telephone: '(021) 781-4920',
        email: 'dkm@masjidnuruliman-pejaten.or.id',
        image: `${SITE}/icon-512.png`,
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Jl. Gunuk V No.8, RT.8/RW.3, Pejaten Timur',
          addressLocality: 'Jakarta Selatan',
          addressRegion: 'DKI Jakarta',
          postalCode: '12510',
          addressCountry: 'ID',
        },
      })}</script>`
    : '';

  return `<noscript><div style="font-family:system-ui,sans-serif;max-width:48rem;margin:0 auto;padding:2rem 1rem;color:#0f172b">
<h1 style="font-size:1.6rem;line-height:1.3;margin:0 0 .75rem">${escapeHtml(title)}</h1>
<p style="margin:0 0 1rem;line-height:1.65">${escapeHtml(content?.intro || description)}</p>
${sections}
${showPrayer ? buildPrayerTable() : ''}
<h2 style="font-size:1.05rem;margin:1.5rem 0 .5rem">Semua halaman</h2>
<ul style="margin:0;padding-left:1.25rem;line-height:1.9">${nav}</ul>
<p style="margin:1.25rem 0 0;font-size:.85rem;color:#45556c">Halaman interaktif memerlukan JavaScript. Untuk pertanyaan, hubungi Sekretariat DKM di (021) 781-4920.</p>
</div></noscript>${schema}`;
};

const replaceMeta = (html, { title, description, url, noindex }) => {
  let out = html;
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(title)}</title>`);
  out = out.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`,
  );
  out = out.replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`);
  // Absolute asset URLs follow the deploy origin, not the value baked into
  // index.html, so previews on another domain do not advertise pages.dev.
  out = out.replace(
    /<meta property="og:image" content="[^"]*" \/>/,
    `<meta property="og:image" content="${SITE}/icon-512.png" />`,
  );
  out = out.replace(
    /<meta name="twitter:image" content="[^"]*" \/>/,
    `<meta name="twitter:image" content="${SITE}/icon-512.png" />`,
  );
  out = out.replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`);
  out = out.replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${escapeHtml(title)}" />`);
  out = out.replace(
    /<meta property="og:description" content="[^"]*" \/>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
  );
  out = out.replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${escapeHtml(title)}" />`);
  out = out.replace(
    /<meta name="twitter:description" content="[^"]*" \/>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`,
  );
  if (noindex) {
    out = out.replace('</head>', '    <meta name="robots" content="noindex, nofollow" />\n  </head>');
  }
  return out;
};

/** Public routes reused for the no-JS navigation block. */
const navLinks = Object.entries(SUB_TO_PATH)
  .filter(([sub, route]) => SECTION_META[sub] && !PRIVATE_PATHS.has(route))
  .map(([sub, route]) => [SECTION_META[sub].title, route]);

const written = [];
for (const [sub, route] of Object.entries(SUB_TO_PATH)) {
  const meta = SECTION_META[sub];
  if (!meta) continue;
  if (route === '/dashboard') continue;

  const url = `${SITE}${route === '/' ? '/' : route}`;
  if (!ROUTE_CONTENT[route]) {
    console.error(`[seo] no static content for route ${route} — add it to src/lib/routeContent.ts`);
    process.exit(1);
  }
  const fallback = buildFallback({
    route,
    title: meta.title,
    description: meta.description,
    links: navLinks,
    isHome: route === '/',
  });
  const html = replaceMeta(template, {
    title: meta.title,
    description: meta.description,
    url,
    noindex: PRIVATE_PATHS.has(route),
  }).replace('<div id="root"></div>', `<div id="root">${fallback}</div>`);

  // Flat `<route>.html`, not `<route>/index.html`.
  //
  // Cloudflare Pages answers `/jadwal-sholat` with a 308 to `/jadwal-sholat/`
  // whenever a directory index exists, while the canonical tag, sitemap and
  // internal links all use the slashless form. A flat file removes the redirect
  // hop and makes the served URL identical to the declared canonical.
  const target = route === '/' ? indexPath : path.join(dist, `${route.replace(/^\//, '')}.html`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html, 'utf8');
  written.push(url);
}

const sitemapUrls = written.filter((url) => !PRIVATE_PATHS.has(new URL(url).pathname));const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls
  .map(
    (url) => `  <url>
    <loc>${url}</loc>
    <changefreq>${url === SITE + '/' ? 'daily' : 'weekly'}</changefreq>
    <priority>${url === SITE + '/' ? '1.0' : '0.7'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(dist, 'sitemap.xml'), sitemap, 'utf8');

// Cloudflare Pages answers a missing path with `404.html` and a real 404 status.
// Without this file every unknown URL returned the SPA shell with HTTP 200 —
// a soft 404 that search engines happily index.
const notFoundHtml = replaceMeta(template, {
  title: 'Halaman tidak ditemukan — Masjid Jami Nurul Iman',
  description: 'Halaman yang Anda cari tidak ada. Silakan pilih salah satu halaman resmi Masjid Jami Nurul Iman Pejaten.',
  url: `${SITE}/404`,
  noindex: true,
}).replace(
  '<div id="root"></div>',
  `<div id="root"><noscript><div style="font-family:system-ui,sans-serif;max-width:48rem;margin:0 auto;padding:2rem 1rem;color:#0f172b">
<h1 style="font-size:1.6rem;line-height:1.3;margin:0 0 .75rem">Halaman tidak ditemukan</h1>
<p style="margin:0 0 1rem;line-height:1.65">Alamat yang Anda buka tidak tersedia di situs Masjid Jami Nurul Iman Pejaten.</p>
<h2 style="font-size:1.05rem;margin:1.5rem 0 .5rem">Halaman resmi</h2>
<ul style="margin:0;padding-left:1.25rem;line-height:1.9">${navLinks
    .map(([label, route]) => `<li><a href="${SITE}${route}" style="color:#047857">${escapeHtml(label)}</a></li>`)
    .join('')}</ul>
<p style="margin:1.25rem 0 0;font-size:.85rem;color:#45556c">Sekretariat DKM: (021) 781-4920.</p>
</div></noscript></div>`,
);
fs.writeFileSync(path.join(dist, '404.html'), notFoundHtml, 'utf8');

const robots = `User-agent: *
Allow: /
Disallow: /dashboard
Disallow: /login

Sitemap: ${SITE}/sitemap.xml
`;
fs.writeFileSync(path.join(dist, 'robots.txt'), robots, 'utf8');

console.log(`[seo] wrote ${written.length} HTML documents + sitemap.xml + robots.txt (${SITE})`);
