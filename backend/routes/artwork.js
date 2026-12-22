const { isObjectIdOrHexString } = require('mongoose');
const { isSvg } = require('../validation');

function identifier(slug) {
  return isObjectIdOrHexString(slug) ? { _id: slug } : { key: slug };
}

async function findArtwork(Svg, slug, withSource = false) {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const fields = 'title category key description tags credit license';
  return Svg.findOne({ ...identifier(slug), svg: { $type: 'string', $ne: '' } })
    .select(withSource ? fields + ' svg' : fields).lean();
}

function artwork(Svg) {
  return async (req, res) => {
    const item = await findArtwork(Svg, req.params.slug, true);
    if (!item) return res.status(404).json({ error: 'Illustration not found' });
    item.exportable = isSvg(item.svg);
    const related = item.category ? await Svg.find({
      category: item.category, _id: { $ne: item._id }, svg: { $type: 'string', $ne: '' },
    }).select('title key svg description').sort({ _id: 1 }).limit(4).lean() : [];
    res.json({ item, related });
  };
}

module.exports = { findArtwork, artwork };
