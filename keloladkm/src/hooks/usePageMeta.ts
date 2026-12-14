import { useEffect } from 'react';

/**
 * Public site origin. The canonical domain is the deployed Cloudflare Pages
 * host; the old `.or.id` domain did not resolve, so pointing `rel=canonical`
 * there told search engines the real page was unreachable.
 */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://keloladkm.pages.dev').replace(/\/$/, '');

const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
  let meta = document.querySelector<HTMLMetaElement>(selector);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attr, key);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
};

/**
 * Sets document <title>, description, canonical, Open Graph and Twitter tags
 * for the current route. Without the canonical/og:url update every page
 * claimed to be the homepage.
 */
export function usePageMeta(title: string, description?: string, path?: string): void {
  useEffect(() => {
    document.title = title;

    if (description) {
      setMeta('meta[name="description"]', 'name', 'description', description);
    }

    const url = `${SITE_URL}${path ?? window.location.pathname}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', url);

    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    if (description) setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    setMeta('meta[property="og:url"]', 'property', 'og:url', url);
  }, [title, description, path]);
}
