import { ref, watch } from 'vue';

export const notice = ref('');
let timeout;
export function notify(message) {
  notice.value = message;
  clearTimeout(timeout);
  timeout = setTimeout(() => { notice.value = ''; }, 3000);
}

function preference(name, fallback, valid) {
  const key = 'illubridge:' + name;
  const state = ref(fallback);
  try {
    const value = JSON.parse(localStorage.getItem(key));
    if (valid(value)) state.value = value;
  } catch { /* No storage available. Keep the session usable. */ }
  watch(state, value => {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { notify('Your preferences will only last for this session.'); }
  });
  return state;
}

export const colors = ['#ff6037', '#4878f4', '#26b993', '#9765ed', '#ffb72f'];
export const validColor = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
export const accent = preference('color', colors[0], validColor);
export const compact = preference('compact', false, v => typeof v === 'boolean');
export const saved = preference('saved', [], v => Array.isArray(v) && v.length <= 100 &&
  v.every(id => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id)));

export function toggleSaved(id) {
  if (saved.value.includes(id)) {
    saved.value = saved.value.filter(key => key !== id);
    notify('Removed from saved');
  } else {
    if (saved.value.length >= 100) return notify('Remove an illustration to save more than 100.');
    saved.value = [id, ...saved.value];
    notify('Saved on this device');
  }
}

export async function catalog(params = {}, signal) {
  const query = new URLSearchParams(params);
  const response = await fetch('/svgs/catalog?' + query, { signal });
  if (!response.ok) throw new Error('Could not load illustrations');
  const data = await response.json();
  return { ...data, items: data.items.map(normalize) };
}

export function normalize(item) {
  return { ...item, title: item.title || 'Untitled illustration', tags: item.tags || [],
    svg: item.svg.replace(/^\s*<svg\b(?![^>]*\sxmlns\s*=)/, '<svg xmlns="http://www.w3.org/2000/svg"') };
}

export function recolor(svg) {
  return svg.replace(/#ff6037\b/gi, accent.value);
}

export function imageSource(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(recolor(svg));
}
