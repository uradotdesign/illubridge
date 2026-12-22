const { existsSync } = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const express = require('express');
const mongoose = require('mongoose');
const Svg = require('./models/Svgs');
const svgRoutes = require('./routes/Svgs');

function createApp({ model = Svg, writeToken, publicDir } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Referrer-Policy', 'no-referrer');
    next();
  });
  app.get('/healthz', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.set('Cache-Control', 'no-store').status(ready ? 200 : 503).json({ ready });
  });
  app.use('/svgs', svgRoutes(model, writeToken));

  if (publicDir) {
    app.use((req, res, next) => {
      res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
      next();
    });
    app.use('/assets', express.static(path.join(publicDir, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(publicDir));
    app.get(['/saved', '/about', '/collections', '/manage'], (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  } else {
    app.get('/', (req, res) => res.send('Homepage'));
  }

  app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
  // Express identifies error middleware by its four arguments.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.status === 413) return res.status(413).json({ error: 'Payload too large' });
    if (err.status === 415) return res.status(415).json({ error: 'Unsupported encoding' });
    if (err.status === 400) return res.status(400).json({ error: 'Invalid request body' });
    console.error('SVG request failed', err.name);
    res.status(500).json({ error: 'Unable to process request' });
  });
  return app;
}

async function start() {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const { MONGODB_URI, SVG_WRITE_TOKEN, PORT = '3000' } = process.env;
  if (!MONGODB_URI) throw new Error('MONGODB_URI is required');
  const port = Number(PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');

  const publicDir = process.env.SERVE_FRONTEND === 'true' ? path.resolve(__dirname, '../frontend/dist') : null;
  if (publicDir && !existsSync(path.join(publicDir, 'index.html'))) {
    console.error('Build the frontend before enabling SERVE_FRONTEND.');
    process.exitCode = 1;
    return;
  }
  await mongoose.connect(MONGODB_URI);
  const server = createApp({ writeToken: SVG_WRITE_TOKEN, publicDir }).listen(port, process.env.HOST);
  await once(server, 'listening');
  console.log(`Listening on port ${port}`);
}

if (require.main === module) {
  start().catch(async (err) => {
    // Connection errors may include credentials or hostnames.
    console.error('Startup failed. Check MONGODB_URI, HOST and PORT.', err.name);
    process.exitCode = 1;
    await mongoose.disconnect();
  });
}

module.exports = createApp;
