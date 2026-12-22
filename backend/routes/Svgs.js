const { timingSafeEqual } = require('node:crypto');
const express = require('express');
const { isObjectIdOrHexString } = require('mongoose');
const { SaxesParser } = require('saxes');
const pageSize = 24;

// Validate document structure only. Consumers must still treat SVG as untrusted.
function isSvg(value) {
  if (typeof value !== 'string') return false;
  const parser = new SaxesParser({ xmlns: true });
  let root;
  parser.on('doctype', () => { throw new Error('Unsupported doctype'); });
  parser.on('opentag', (tag) => { root ??= tag; });
  try {
    parser.write(value).close();
    return root.local === 'svg' && (!root.uri || root.uri === 'http://www.w3.org/2000/svg');
  } catch {
    return false;
  }
}

module.exports = function svgRoutes(Svg, token) {
  const router = express.Router();

  function authorize(req, res, next) {
    if (!token) return res.status(403).json({ error: 'Writes disabled' });
    const expected = Buffer.from(`Bearer ${token}`);
    const supplied = Buffer.from(req.get('authorization') || '');
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
      res.set('WWW-Authenticate', 'Bearer');
      return res.status(401).json({ error: 'Authorization required' });
    }
    next();
  }

  function validate(req, res, next) {
    if (!isSvg(req.body?.svg)) {
      return res.status(400).json({ error: 'A valid SVG document is required' });
    }
    next();
  }

  function sendRecord(res, record) {
    if (!record) return res.status(404).json({ error: 'SVG not found' });
    res.json(record);
  }

  const body = [express.json({ limit: '256kb' }), validate];

  router.param('id', (req, res, next, id) => {
    if (!isObjectIdOrHexString(id)) return res.status(400).json({ error: 'Invalid ID' });
    next();
  });

  router.get('/', async (req, res) => {
    const { after } = req.query;
    if (after !== undefined && !isObjectIdOrHexString(after)) {
      return res.status(400).json({ error: 'Invalid cursor' });
    }
    const filter = after ? { _id: { $gt: after } } : {};
    const records = await Svg.find(filter).sort({ _id: 1 }).limit(pageSize + 1).lean();
    if (records.length > pageSize) res.set('X-Next-Cursor', String(records[pageSize - 1]._id));
    res.json(records.slice(0, pageSize));
  });

  router.get('/get/:id', async (req, res) => {
    sendRecord(res, await Svg.findById(req.params.id));
  });

  router.post('/new', authorize, ...body, async (req, res) => {
    const record = await Svg.create({ svg: req.body.svg });
    res.status(201).json(record);
  });

  router.put('/update/:id', authorize, ...body, async (req, res) => {
    const updated = await Svg.findByIdAndUpdate(
      req.params.id,
      { $set: { svg: req.body.svg } },
      { returnDocument: 'after', runValidators: true },
    );
    sendRecord(res, updated);
  });

  router.delete('/delete/:id', authorize, async (req, res) => {
    sendRecord(res, await Svg.findByIdAndDelete(req.params.id));
  });

  return router;
};
