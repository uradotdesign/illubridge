const { isObjectIdOrHexString } = require('mongoose');
const { isSvg } = require('../validation');
const { etag } = require('./revisions');
const collation = { locale: 'en', strength: 2 };
const sorts = { featured: { _id: 1 }, newest: { _id: -1 }, title: { title: 1, _id: 1 } };
const pageSize = 24;

module.exports = function catalog(Svg) {
  return async (req, res) => {
    const { q = '', category = '', sort = 'featured', page = '1', ids, keys } = req.query;
    if (![q, category, sort, page].every(v => typeof v === 'string') ||
        q.length > 80 || category.length > 32 || !Object.hasOwn(sorts, sort) ||
        !/^[1-9]\d{0,4}$/.test(page) || (ids !== undefined && typeof ids !== 'string')) {
      return res.status(400).json({ error: 'Invalid search parameters' });
    }
    const filter = { svg: { $type: 'string', $ne: '' } };
    if (keys !== undefined) {
      const list = typeof keys === 'string' ? keys.split(',') : [];
      if (ids !== undefined || !list.length || list.length > pageSize ||
          !list.every(key => /^[a-z0-9-]{1,100}$/.test(key))) {
        return res.status(400).json({ error: 'Invalid artwork keys' });
      }
      filter.key = { $in: list };
    }
    if (ids !== undefined) {
      const selection = ids ? ids.split(',') : [];
      if (selection.length > 100 || !selection.every(isObjectIdOrHexString)) {
        return res.status(400).json({ error: 'Invalid selection' });
      }
      filter._id = { $in: [...new Set(selection.map(id => id.toLowerCase()))] };
    }
    if (category) filter.category = category;
    // Literal terms, each of which can match a different field.
    if (q.trim()) {
      const terms = q.trim().split(/\s+/);
      filter.$and = terms.map(term => {
        const pattern = new RegExp(RegExp.escape(term), 'i');
        return { $or: ['title', 'tags', 'category', 'description'].map(field => ({ [field]: pattern })) };
      });
    }
    const [items, total, topics] = await Promise.all([
      Svg.find(filter).select('svg key title category description tags credit license __v')
        .collation(collation).sort(sorts[sort]).skip((Number(page) - 1) * pageSize)
        .limit(pageSize).lean(),
      Svg.countDocuments(filter).collation(collation),
      Svg.distinct('category', { svg: { $type: 'string', $ne: '' } }).collation(collation),
    ]);
    // Legacy records can contain markup outside the static export profile.
    for (const item of items) {
      item.exportable = isSvg(item.svg);
      item.etag = etag(item);
      delete item.__v;
    }
    const result = { items, total, topics: topics.filter(Boolean).sort() };
    // Never interpret filtered-out bookmarks or a partial page as deleted artwork.
    const requested = filter._id?.$in;
    if (requested && !q.trim() && !category && page === '1' && total < requested.length) {
      const ids = items.length === total ? items.map(item => item._id) : await Svg.distinct('_id', filter);
      const available = new Set(ids.map(String));
      result.unavailable = requested.filter(id => !available.has(id.toLowerCase()));
    }
    res.json(result);
  };
};
module.exports.collation = collation;
