const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { findArtwork } = require('./routes/artwork');
const { artPath, publicPaths, pages, metadata } = require('../frontend/src/metadata.js');

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function renderHead(meta) {
  const tags = Object.entries(meta.tags).map(([name, value]) =>
    `<meta ${name.startsWith('og:') ? 'property' : 'name'}="${name}" content="${escape(value)}">`);
  tags.push(`<title>${escape(meta.title)}</title>`);
  if (meta.canonical) tags.push(`<link rel="canonical" href="${escape(meta.canonical)}">`);
  if (meta.schema) tags.push(`<script type="application/ld+json">${JSON.stringify(meta.schema).replaceAll('<', '\\u003c')}</script>`);
  return tags.join('\n    ');
}

function site(app, Svg, publicDir, siteUrl) {
  const origin = siteUrl ? new URL(siteUrl).origin : '';
  if (siteUrl && !/^https?:\/\//.test(origin)) throw new Error('Invalid SITE_URL');
  const shell = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8')
    .replace(/<meta name="description"[^>]*>/, '');
  app.use((req, res, next) => {
    res.set('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
    next();
  });
  app.get('/robots.txt', (req, res) => {
    res.type('text').send('User-agent: *\nAllow: /\n' + (origin ? 'Sitemap: ' + origin + '/sitemap.xml\n' : ''));
  });
  app.get('/sitemap.xml', async (req, res) => {
    if (!origin) return res.status(503).type('text').send('Configure SITE_URL to enable the sitemap.');
    const items = await Svg.find({ svg: { $type: 'string', $ne: '' } }).select('key').lean();
    const urls = [...publicPaths, ...items.map(artPath)];
    res.type('xml').send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.map(url => '<url><loc>' + escape(origin + url) + '</loc></url>').join('') + '</urlset>');
  });
  app.use('/assets', express.static(path.join(publicDir, 'assets'), { maxAge: '1y', immutable: true }));
  function sendPage(req, res, item = null, status = 200) {
    const meta = metadata(req.path, item, origin, !!(req.query.art || req.query.q || req.query.topic || req.query.view));
    res.status(status).type('html').send(shell.replace(/<title>.*?<\/title>/, () => renderHead(meta)));
  }
  app.get([...Object.keys(pages), '/index.html'], (req, res) => {
    if (req.path === '/index.html') return res.redirect(301, '/');
    sendPage(req, res);
  });
  app.get('/illustrations/:slug', async (req, res) => {
    const item = await findArtwork(Svg, req.params.slug);
    sendPage(req, res, item, item ? 200 : 404);
  });
  app.use(express.static(publicDir, { index: false }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/svgs/') || !req.accepts('html')) return next();
    sendPage(req, res, null, 404);
  });
}

module.exports = site;
