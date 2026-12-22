// This module runs in both the browser and the Node 24 frontend host.
import { packs, packPath } from './packs.js';

export const pages = {
  '/': ['Digital security illustrations', 'Browse SVG illustrations for privacy and digital security. Pick a color and download editable vectors or transparent PNGs.'],
  '/collections': ['Illustration collections', 'Find coordinated illustrations about accounts, devices, data, privacy, networks and online threats.'],
  '/guide': ['How to use Illubridge', 'Learn how to customize illustrations, choose an export size, collect bookmarks and credit each artist.'],
  '/about': ['About Illubridge', 'Learn about the Illubridge illustration library, artwork credits, licensing and local storage.'],
  '/saved': ['Saved illustrations', 'View bookmarks stored on this device and download a collection as a ZIP.'],
  '/manage': ['Manage illustrations', 'Upload and edit artwork in the Illubridge library.'],
  '/packs': ['Illustration packs', 'Browse themed illustration packs for accounts, privacy, smart homes and more. Customize colors and export SVG or PNG files with credits.'],
  '/packs/new': ['Create a pack', 'Mix artwork from across the library. Choose an accent color, arrange the illustrations and print a sheet or download a ZIP.'],
  '/packs/mine': ['My pack', 'View a collection stored in this browser.'],
  '/packs/shared': ['Shared pack', 'Explore a shared selection of illustrations and save or download your favorites.'],
  ...Object.fromEntries(packs.map(pack => [packPath(pack), [pack.title + ' illustrations', pack.description]])),
};
export const publicPaths = ['/', '/collections', '/guide', '/about', '/packs', ...packs.map(packPath)];
export function artPath(item) {
  return '/illustrations/' + (item.key || item._id);
}

export function metadata(path, item, origin, filtered = false, unavailable = false) {
  const normalized = path.toLowerCase().replace(/\/$/, '') || '/';
  if (Object.hasOwn(pages, normalized)) path = normalized;
  const page = Object.hasOwn(pages, path) ? pages[path] : null;
  const fallback = unavailable
    ? ['Illustration unavailable', 'Please try loading this illustration again.']
    : ['Page not found', 'This page is unavailable. Explore the Illubridge library instead.'];
  const [title, description] = item
    ? [item.title || 'Untitled illustration', item.description || 'View this digital security illustration in Illubridge.']
    : page || fallback;
  const canonical = origin ? origin + (item ? artPath(item) : path) : '';
  const indexable = item || (publicPaths.includes(path) && !filtered);
  const fullTitle = title + ' · Illubridge';
  const image = origin ? origin + '/social.png' : '/social.png';
  const tags = {
    description,
    robots: indexable ? 'index,follow' : 'noindex,follow',
    'og:type': 'website',
    'og:site_name': 'Illubridge',
    'og:title': fullTitle,
    'og:description': description,
    'og:image': image,
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': 'Illubridge digital security illustration library',
    'twitter:card': 'summary_large_image',
    'twitter:title': fullTitle,
    'twitter:description': description,
    'twitter:image': image,
  };
  if (canonical) tags['og:url'] = canonical;
  const schema = indexable ? {
    '@context': 'https://schema.org',
    '@type': item ? 'ImageObject' : path === '/about' ? 'AboutPage' : path === '/guide' ? 'WebPage' : 'CollectionPage',
    name: title, description, url: canonical || undefined,
    ...(item ? { encodingFormat: 'image/svg+xml', creditText: item.credit || undefined, keywords: item.tags } : {}),
  } : null;
  return { title: fullTitle, tags, canonical, schema };
}
