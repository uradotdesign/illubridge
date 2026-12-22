import DOMPurify from 'dompurify';
import { accent, recolor, notify, catalog } from './library';

export function markup(item, color = accent.value) {
  if (!item.exportable) throw new Error('This artwork is available for preview only.');
  return DOMPurify.sanitize(recolor(item.svg, color), {
    USE_PROFILES: { svg: true }, FORBID_TAGS: ['style', 'foreignObject'], FORBID_ATTR: ['style'],
  });
}

function filename(item) {
  return item.key || item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + item._id;
}

function save(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

export const validWidth = width => Number.isInteger(width) && width >= 32 && width <= 4096;

async function rasterize(source, width, background) {
  if (!validWidth(width)) throw new Error('Invalid export width');
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
  await img.decode();
  const height = Math.round(width * img.naturalHeight / img.naturalWidth);
  if (!Number.isFinite(height) || height < 1 || height > 8192) throw new Error('Invalid export height');
  const canvas = document.createElement('canvas');
  try {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    if (!blob) throw new Error('PNG encoding failed');
    return blob;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function download(item, format = 'svg', width = 1440, background = '') {
  try {
    const source = markup(item);
    const blob = format === 'svg' ? new Blob([source], { type: 'image/svg+xml' })
      : await rasterize(source, width, background);
    save(blob, filename(item) + '.' + format);
  } catch {
    notify('Could not export this illustration.');
  }
}

export async function downloadSet(ids, {
  name = 'illubridge', items, format = 'svg', width = 1440, background = '', signal, onProgress,
} = {}) {
  const color = accent.value;
  const { strToU8, zipSync } = await import('fflate');
  const files = {};
  const notes = [];
  // Fixed batches prevent a deletion during export from shifting later pages.
  for (let offset = 0; offset < ids.length; offset += 24) {
    const batch = ids.slice(offset, offset + 24);
    const records = items ? items.filter(item => batch.includes(item._id))
      : (await catalog({ ids: batch.join(',') }, signal)).items;
    for (const item of records) {
      signal?.throwIfAborted();
      if (!item.exportable) continue;
      const path = filename(item) + '.' + format;
      const source = markup(item, color);
      // Render one image at a time and store compressed PNGs without recompressing them.
      files[path] = format === 'png'
        ? new Uint8Array(await (await rasterize(source, width, background)).arrayBuffer())
        : strToU8(source);
      notes.push([path, item.credit, item.license || 'License unspecified'].filter(Boolean).join(' — '));
      onProgress?.(notes.length);
    }
  }
  signal?.throwIfAborted();
  if (!notes.length) return notify('No downloadable illustrations in this selection.');
  files['credits.txt'] = strToU8(notes.join('\n'));
  save(new Blob([zipSync(files, { level: format === 'png' ? 0 : 3 })], { type: 'application/zip' }), name + '.zip');
  const skipped = ids.length - notes.length;
  notify(`Exported ${notes.length} ${format.toUpperCase()} ${notes.length === 1 ? 'file' : 'files'}` +
    (skipped ? ` · ${skipped} unavailable` : ''));
}
