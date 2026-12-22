import { catalog, validColor } from './library';

export function shareUrl(ids, color) {
  const url = new URL('/packs/shared', location.origin);
  url.hash = color.slice(1) + '/' + ids.join(',');
  return url.href;
}

export function parseSelection(hash) {
  if (hash.length > 2508 || hash[7] !== '/') return null;
  const color = hash.slice(0, 7);
  const ids = hash.slice(8).split(',');
  if (!validColor(color) || ids.length > 100 || !ids.every(id => /^[a-f0-9]{24}$/.test(id))) return null;
  return { ids: [...new Set(ids)], color: color.toLowerCase() };
}

export async function loadSelection(ids, signal) {
  const byId = new Map();
  for (let i = 0; i < ids.length; i += 24) {
    const batch = ids.slice(i, i + 24);
    const { items } = await catalog({ ids: batch.join(',') }, signal);
    for (const item of items) byId.set(item._id, item);
  }
  return ids.map(id => byId.get(id)).filter(Boolean);
}
