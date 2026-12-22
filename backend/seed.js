const fs = require('node:fs');
const path = require('node:path');
const mongoose = require('mongoose');
const Svg = require('./models/Svgs');
const catalog = require('./library/catalog.json');
const { isSvg } = require('./validation');

// Only insert missing artwork. Running this again preserves edits made in the library.
async function seed() {
  const records = catalog.map(entry => {
    const svg = fs.readFileSync(path.join(__dirname, 'library', entry.key + '.svg'), 'utf8');
    if (!isSvg(svg)) throw new Error('Invalid artwork');
    return new Svg({ ...entry, svg, credit: 'Illubridge' });
  });
  await Promise.all(records.map(record => record.validate()));
  await Svg.init();
  let added = 0;
  for (const record of records) {
    const result = await Svg.updateOne({ key: record.key }, { $setOnInsert: record.toObject() },
      { upsert: true, timestamps: false });
    added += result.upsertedCount;
  }
  return added;
}

if (require.main === module) {
  if (fs.existsSync('.env')) process.loadEnvFile('.env');
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  mongoose.connect(process.env.MONGODB_URI)
    .then(seed)
    .then(count => console.log('Illustrations added', count))
    .catch(error => {
      console.error('Import failed', error.name);
      process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
}

module.exports = seed;
