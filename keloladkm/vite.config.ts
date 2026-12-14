import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';
import { defineConfig } from 'vite';

/**
 * Production builds must not silently ship a localhost API URL: the deployed
 * bundle would call http://localhost:8000 and every dashboard request would
 * fail while the build stayed green. Fail loudly at build time instead.
 */
const assertApiUrl = (mode: string, command: string) => {
  // Only a real bundle build ships the URL; `vite preview` and `dev` do not.
  if (command !== 'build' || mode !== 'production') return;
  const apiUrl = process.env.VITE_API_URL;
  if (!apiUrl) {
    throw new Error(
      '[build] VITE_API_URL is not set. Refusing to build a production bundle with the localhost default.',
    );
  }
  // Escape hatch for end-to-end runs against a local API (cookie/CSRF flow).
  // It must be requested explicitly, so a forgotten .env can never ship it.
  const allowLocal = process.env.ALLOW_LOCAL_API === 'true';
  if (!allowLocal && /localhost|127\.0\.0\.1/.test(apiUrl)) {
    throw new Error(
      `[build] VITE_API_URL points to localhost (${apiUrl}). Set the public API URL for production builds.`,
    );
  }
  if (!allowLocal && !/^https:\/\//.test(apiUrl)) {
    throw new Error(`[build] VITE_API_URL must use https in production (got ${apiUrl}).`);
  }
};

export default defineConfig(({ mode, command }) => {
  assertApiUrl(mode, command);
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico'],
        manifest: {
          name: 'KelolaDKM - Masjid Jami Nurul Iman',
          short_name: 'KelolaDKM',
          description: 'Platform Digital Terpadu Manajemen Masjid & Portal Jamaah',
          theme_color: '#064e3b',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
          // Deploys replace hashed bundles, but a service worker that keeps stale
          // precache entries can serve yesterday's app for days. Drop caches that
          // the new manifest no longer references, and make the navigation route
          // resolve through the freshly precached shell instead of the HTTP cache.
          cleanupOutdatedCaches: true,
          navigateFallback: 'index.html',
          // API traffic must never enter the SW cache: responses can be
          // authenticated, and a shared cache would leak one session's data to
          // the next user on the same device (and serve stale balances).
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [],
        },
      }),
    ],
    define: {
      'process.env.GOOGLE_MAPS_PLATFORM_KEY': JSON.stringify(process.env.GOOGLE_MAPS_PLATFORM_KEY || ''),
    },
    resolve: {
      alias: { '@': path.resolve(__dirname, '.') },
    },
    build: {
      target: 'es2020',
      cssCodeSplit: true,
      sourcemap: false,
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            vendor: ['react', 'react-dom', 'react-router-dom'],
            motion: ['motion/react'],
            maps: ['@vis.gl/react-google-maps'],
            icons: ['lucide-react'],
          },
        },
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
