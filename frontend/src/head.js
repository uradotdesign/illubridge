import { metadata } from './metadata';

const origin = new URL(document.querySelector('link[rel=canonical]')?.href || location.origin).origin;

function update(selector, tag, attributes) {
  const node = document.head.querySelector(selector) || document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (!node.isConnected) document.head.append(node);
  return node;
}

export function setHead(route, item = null, unavailable = false) {
  const meta = metadata(route.path, item, origin, !!(route.query.q || route.query.art || route.query.topic || route.query.view), unavailable);
  document.title = meta.title;
  update('link[rel=canonical]', 'link', { rel: 'canonical', href: meta.canonical });
  for (const [name, content] of Object.entries(meta.tags)) {
    const attr = name.startsWith('og:') ? 'property' : 'name';
    update(`meta[${attr}="${name}"]`, 'meta', { [attr]: name, content });
  }
  const selector = 'script[type="application/ld+json"]';
  if (meta.schema) {
    update(selector, 'script', { type: 'application/ld+json' }).textContent = JSON.stringify(meta.schema);
  } else document.head.querySelector(selector)?.remove();
}
