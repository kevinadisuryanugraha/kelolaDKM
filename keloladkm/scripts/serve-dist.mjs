/**
 * Static file server for `dist/`, mirroring how Cloudflare Pages answers a
 * request: try the exact file, then `<route>.html`, then `<route>/index.html`,
 * then fall back to the SPA shell.
 *
 * `vite preview` does NOT do that — it silently serves the root index.html for
 * every route, which hides both the prerendered metadata and the per-route
 * no-JS fallback. Use this server when you want to test what actually ships.
 *
 * Usage:
 *   node scripts/serve-dist.mjs [port]     # default 4174
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(__dirname, '..', 'dist');
const port = Number(process.argv[2] || process.env.PORT || 4174);

if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('[serve-dist] dist/index.html not found — run `npm run build` first.');
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** Reject traversal and resolve to an existing file inside dist only. */
const resolveFile = (pathname) => {
  const clean = decodeURIComponent(pathname.split('?')[0]);
  const candidate = path.resolve(dist, `.${clean}`);
  if (!candidate.startsWith(dist)) return null;
  const stat = fs.existsSync(candidate) ? fs.statSync(candidate) : null;
  if (stat?.isFile()) return candidate;
  // Cloudflare Pages serves `/jadwal-sholat` from `jadwal-sholat.html`.
  const flat = `${candidate}.html`;
  if (!path.extname(candidate) && fs.existsSync(flat) && fs.statSync(flat).isFile()) return flat;
  if (stat?.isDirectory()) {
    const index = path.join(candidate, 'index.html');
    if (fs.existsSync(index)) return index;
  }
  const nested = path.join(candidate, 'index.html');
  if (fs.existsSync(nested)) return nested;
  return null;
};

const server = http.createServer((req, res) => {
  const url = req.url || '/';
  const resolved = resolveFile(url);
  // Cloudflare Pages serves `404.html` (when present) with a real 404 status for
  // anything that does not resolve. Mirroring that locally keeps "does this URL
  // exist?" answerable without deploying.
  const notFound = path.join(dist, '404.html');
  const file = resolved || (fs.existsSync(notFound) ? notFound : path.join(dist, 'index.html'));
  if (!resolved && fs.existsSync(notFound)) res.statusCode = 404;
  const ext = path.extname(file).toLowerCase();
  res.setHeader('content-type', TYPES[ext] || 'application/octet-stream');
  res.setHeader('cache-control', ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable');
  fs.createReadStream(file).pipe(res);
});

server.listen(port, () => console.log(`[serve-dist] http://localhost:${port}`));
