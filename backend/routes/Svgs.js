const { timingSafeEqual } = require('node:crypto');
const express = require('express');
const { isObjectIdOrHexString } = require('mongoose');
const { readArtwork } = require('../validation');
const catalog = require('./catalog');
const { artwork } = require('./artwork');
const { etag, matchRevision, conflict } = require('./revisions');
const pageSize = 24;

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
    req.artwork = readArtwork(req.body);
    if (!req.artwork) {
      return res.status(400).json({ error: 'Check the metadata and use a static SVG with no scripts, external files or styles.' });
    }
    next();
  }

  function sendRecord(req, res, record) {
    if (!record && req.get('If-Match') !== undefined) return conflict(res);
    if (!record) return res.status(404).json({ error: 'SVG not found' });
    if (req.method !== 'DELETE') res.set('ETag', etag(record));
    res.json(record);
  }

  const body = [express.json({ limit: '256kb' }), validate];

  router.param('id', (req, res, next, id) => {
    if (!isObjectIdOrHexString(id)) return res.status(400).json({ error: 'Invalid ID' });
    next();
  });

  router.get('/catalog', catalog(Svg));
  router.get('/artwork/:slug', artwork(Svg));

  router.get('/topics', async (req, res) => {
    const groups = await Svg.aggregate([
      { $match: { category: { $type: 'string', $ne: '' }, svg: { $type: 'string', $ne: '' } } },
      { $sort: { _id: 1 } },
      { $group: { _id: '$category', total: { $sum: 1 }, cover: { $first: '$svg' } } },
      { $sort: { _id: 1 } },
      { $limit: 100 },
    ]).collation(catalog.collation);
    res.json(groups);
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
    sendRecord(req, res, await Svg.findById(req.params.id));
  });

  router.post('/new', authorize, ...body, async (req, res) => {
    const record = await Svg.create(req.artwork);
    sendRecord(req, res.status(201), record);
  });

  router.put('/update/:id', authorize, matchRevision, ...body, async (req, res) => {
    const updated = await Svg.findOneAndUpdate(
      req.target,
      { $set: req.artwork, $inc: { __v: 1 } },
      { returnDocument: 'after', runValidators: true },
    );
    sendRecord(req, res, updated);
  });

  router.delete('/delete/:id', authorize, matchRevision, async (req, res) => {
    sendRecord(req, res, await Svg.findOneAndDelete(req.target));
  });

  return router;
};
