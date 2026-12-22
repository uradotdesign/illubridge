// Include the revision in the write query so two simultaneous saves cannot both win.
function etag(record) {
  return `"${record._id}-${record.__v ?? 0}"`;
}

function matchRevision(req, res, next) {
  const value = req.get('If-Match');
  const id = req.params.id.toLowerCase();
  req.target = { _id: id };
  if (value === undefined || value === '*') return next();

  const revisions = [];
  for (const part of value.split(',')) {
    const match = /^"([a-f0-9]{24})-(\d+)"$/.exec(part.trim());
    if (match?.[1] === id && Number.isSafeInteger(Number(match[2]))) revisions.push(Number(match[2]));
  }
  if (!revisions.length) return conflict(res);
  // Older imports may have no version key until their first edit.
  if (revisions.includes(0)) revisions.push(null);
  req.target.__v = { $in: revisions };
  next();
}

function conflict(res) {
  return res.status(412).json({ error: 'This illustration changed or was deleted. Reload it before trying again.' });
}

module.exports = { etag, matchRevision, conflict };
