const { isObjectIdOrHexString } = require('mongoose');
const { isSvg } = require('../validation');
const sorts = { featured: { _id: 1 }, newest: { _id: -1 }, title: { title: 1, _id: 1 } };
const pageSize = 24;

module.exports = function catalog(Svg) {
  return async (req, res) => {
    const { q = '', category = '', sort = 'featured', page = '1', ids } = req.query;
    if (![q, category, sort, page].every(v => typeof v === 'string') ||
        q.length > 80 || category.length > 32 || !Object.hasOwn(sorts, sort) ||
        !/^[1-9]\d{0,4}$/.test(page) || (ids !== undefined && typeof ids !== 'string')) {
      return res.status(400).json({ error: 'Invalid search parameters' });
    }
    const filter = { svg: { $type: 'string', $ne: '' } };
    if (ids !== undefined) {
      const keys = ids ? ids.split(',') : [];
      if (keys.length > 100 || !keys.every(isObjectIdOrHexString)) {
        return res.status(400).json({ error: 'Invalid selection' });
      }
      filter._id = { $in: keys };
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
      Svg.find(filter).select('svg key title category description tags credit license')
        .collation({ locale: 'en', strength: 2 }).sort(sorts[sort]).skip((Number(page) - 1) * pageSize)
        .limit(pageSize).lean(),
      Svg.countDocuments(filter),
      Svg.distinct('category', { svg: { $type: 'string', $ne: '' } }),
    ]);
    // Legacy records can contain markup outside the static export profile.
    for (const item of items) item.exportable = isSvg(item.svg);
    res.json({ items, total, topics: topics.filter(Boolean).sort() });
  };
};
