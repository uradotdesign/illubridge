const { SaxesParser } = require('saxes');

// The gallery offers standalone downloads, so accept static, self-contained art.
const elements = new Set('svg g defs title desc path rect circle ellipse line polyline polygon text tspan pattern clipPath mask linearGradient radialGradient stop symbol use'.split(' '));
const attrs = new Set(('xmlns xmlns:xlink width height viewBox version preserveAspectRatio id transform opacity ' +
  'x y x1 x2 y1 y2 cx cy r rx ry d points dx dy fx fy offset gradientUnits gradientTransform ' +
  'patternUnits patternTransform patternContentUnits fill fill-opacity fill-rule stroke stroke-width stroke-opacity ' +
  'stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset clip-path clip-rule mask ' +
  'stop-color stop-opacity font-size font-weight text-anchor href xlink:href vector-effect').split(' '));

function isSvg(value) {
  if (typeof value !== 'string') return false;
  const parser = new SaxesParser({ xmlns: true });
  const reject = () => { throw new Error('Unsupported SVG'); };
  let root;
  parser.on('doctype', reject);
  parser.on('processinginstruction', reject);
  parser.on('opentag', tag => {
    root ??= tag;
    if (!elements.has(tag.name) || (tag.uri && tag.uri !== 'http://www.w3.org/2000/svg')) reject();
    for (const attr of Object.values(tag.attributes)) {
      if (!attrs.has(attr.name)) reject();
      if (attr.local === 'href' && !/^#[\w.-]+$/.test(attr.value)) reject();
      if (['fill', 'stroke', 'clip-path', 'mask', 'stop-color'].includes(attr.name)
        && !/^(?:[\w#-]+|url\(#[\w.-]+\)|rgba?\([\d.,% ]+\))$/i.test(attr.value)) reject();
    }
  });
  try {
    parser.write(value).close();
    return root?.name === 'svg';
  } catch {
    return false;
  }
}

function readArtwork(body) {
  if (!isSvg(body?.svg)) return null;
  const result = { svg: body.svg };
  for (const [field, max] of Object.entries({ title: 80, category: 32, description: 300, credit: 100, license: 100 })) {
    if (body[field] === undefined) continue;
    if (typeof body[field] !== 'string' || body[field].length > max) return null;
    result[field] = body[field].trim();
    if (!result[field] && ['title', 'category'].includes(field)) return null;
  }
  if (body.tags !== undefined) {
    if (!Array.isArray(body.tags) || body.tags.length > 12 ||
      body.tags.some(t => typeof t !== 'string' || !t.trim() || t.length > 32)) return null;
    result.tags = [...new Set(body.tags.map(t => t.trim().toLowerCase()))];
  }
  return result;
}

module.exports = { isSvg, readArtwork };
