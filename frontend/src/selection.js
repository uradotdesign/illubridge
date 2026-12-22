import { catalog, preference, validColor } from './library';

export const personal = preference('packs', [], value => Array.isArray(value) && value.length <= 50 &&
  value.every(pack => pack && typeof pack.name === 'string' && pack.name.trim() && pack.name.length <= 64 &&
    typeof pack.id === 'string' && /^[a-f0-9-]{36}$/.test(pack.id) && validColor(pack.color) &&
    Array.isArray(pack.ids) && pack.ids.length > 0 && pack.ids.length <= 100 &&
    pack.ids.every(id => typeof id === 'string' && /^[a-f0-9]{24}$/.test(id))));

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
