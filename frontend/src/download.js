import DOMPurify from 'dompurify';
import { imageSource, recolor, notify, catalog } from './library';

export function markup(item) {
  if (!item.exportable) throw new Error('This artwork is available for preview only.');
  return DOMPurify.sanitize(recolor(item.svg), {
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

export async function download(item, format = 'svg', width = 1440) {
  try {
    const source = markup(item);
    if (format === 'svg') {
      save(new Blob([source], { type: 'image/svg+xml' }), filename(item) + '.svg');
    } else {
      const img = new Image();
      img.src = imageSource(source);
      await img.decode();
      const canvas = document.createElement('canvas');
      const ratio = img.naturalHeight / img.naturalWidth;
      if (!Number.isFinite(ratio) || ratio <= 0 || width * ratio > 8192) throw new Error();
      canvas.width = width;
      canvas.height = Math.round(width * ratio);
      canvas.getContext('2d').drawImage(img, 0, 0, width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve));
      if (!blob) throw new Error();
      save(blob, filename(item) + '.png');
    }
  } catch {
    notify('Could not export this illustration.');
  }
}

export async function downloadSet(ids) {
  const { strToU8, zipSync } = await import('fflate');
  const files = {};
  const notes = [];
  for (let page = 1; page <= 5; page++) {
    const result = await catalog({ ids: ids.join(','), page });
    for (const item of result.items) {
      if (!item.exportable) continue;
      const name = filename(item) + '.svg';
      files[name] = strToU8(markup(item));
      notes.push([name, item.credit, item.license || 'License unspecified'].filter(Boolean).join(' — '));
    }
    if (!result.items.length || page * 24 >= result.total) break;
  }
  if (!notes.length) return notify('No downloadable illustrations in this selection.');
  files['credits.txt'] = strToU8(notes.join('\n'));
  save(new Blob([zipSync(files, { level: 3 })], { type: 'application/zip' }), 'illubridge.zip');
  notify('Exported ' + notes.length + ' SVG files');
}
