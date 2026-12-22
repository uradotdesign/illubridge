import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { strFromU8, unzipSync } from 'fflate';

const art = {
  _id: '0123456789abcdef01234567', title: 'Secure mail', tags: ['email'], category: 'Privacy',
  description: 'An envelope', exportable: true, key: 'mail',
  svg: '<svg viewBox="0 0 10 10" width="10" height="10"><circle cx="5" cy="5" r="3" fill="#ff6037"/></svg>',
};
const second = { ...art, _id: '1123456789abcdef01234567', title: 'Backup', category: 'Data', key: 'backup' };
const payload = (items, total = items.length) => ({ items, total, topics: ['Privacy', 'Data'] });
const pattern = '**/svgs/catalog?*';

async function file(page, button) {
  const downloading = page.waitForEvent('download');
  await button.click();
  const result = await downloading;
  return readFile(await result.path());
}

test('renders images in pages and navigates to about', async ({ page }) => {
  await page.route(pattern, route => route.fulfill({
    json: payload([route.request().url().includes('page=2') ? second : art], 2),
  }));
  await page.goto('/');
  const images = page.locator('article img');
  await expect(images).toHaveCount(1);
  await expect(images.first()).toHaveJSProperty('naturalWidth', 10);
  await expect(page.locator('.canvas svg')).toHaveCount(0);
  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(images).toHaveCount(2);
  await expect(page.getByText('Load more')).toHaveCount(0);
  await page.getByLabel('Open Secure mail').click();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Backup');
  await page.getByLabel('Previous illustration').click();
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Secure mail');
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: 'About' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('shuffle opens a shareable illustration with precise color and PNG controls', async ({ page }) => {
  await page.route(pattern, route => route.fulfill({ json: payload([art]) }));
  await page.route('**/svgs/artwork/mail', route => route.fulfill({ json: { item: art, related: [second] } }));
  await page.goto('/');
  await page.getByLabel('Shuffle illustrations').click();
  await page.getByRole('link', { name: 'Full page' }).click();
  await expect(page).toHaveTitle('Secure mail · Illubridge');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /\/illustrations\/mail$/);
  await expect(page.getByRole('link', { name: /Backup/ })).toHaveAttribute('href', '/illustrations/backup');
  await page.getByLabel('Accent hex code').fill('258ACE');
  await expect(page.getByLabel('Custom color')).toHaveValue('#258ace');
  await page.getByRole('button', { name: 'PNG', exact: true }).click();
  await page.getByLabel('PNG width').selectOption('custom');
  const width = page.getByLabel('Width in pixels');
  const download = page.getByRole('button', { name: 'Download PNG' });
  await width.fill('4100');
  await expect(download).toBeDisabled();
  await width.fill('512');
  await page.getByLabel('Background').selectOption('#f9f1dc');
  const png = await file(page, download);
  expect(png.readUInt32BE(16)).toBe(512);
  expect(png.readUInt32BE(20)).toBe(512);
  await page.getByRole('navigation').getByText('Guide').click();
  await expect(page).toHaveTitle(/How to use Illubridge/);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /How to use Illubridge/);
});

test('illustration pages distinguish temporary failures from missing artwork', async ({ page }) => {
  let attempts = 0;
  await page.route('**/svgs/artwork/mail', route => route.fulfill({ status: attempts++ ? 404 : 503 }));
  await page.goto('/illustrations/mail');
  await expect(page).toHaveTitle(/Illustration unavailable/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page).toHaveTitle(/Page not found/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,follow');
});

test('editor accepts a dropped file, deduplicates tags and conceals the token', async ({ page }) => {
  await page.route(pattern, route => route.fulfill({ json: payload([art]) }));
  await page.goto('/manage');
  await page.locator('.drop').evaluate((drop, source) => {
    const { DataTransfer, File, DragEvent } = drop.ownerDocument.defaultView;
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File([source], 'secure-mail.svg', { type: 'image/svg+xml' }));
    drop.dispatchEvent(new DragEvent('drop', { dataTransfer }));
  }, art.svg);
  await expect(page.getByLabel('Title')).toHaveValue('secure mail');
  const tags = page.getByLabel('Search tags');
  await tags.fill('Inbox, email, inbox');
  await tags.press('Enter');
  await expect(page.getByLabel('Remove inbox')).toHaveCount(1);
  await page.getByLabel('Remove email').click();
  await expect(page.getByLabel('Remove email')).toHaveCount(0);
  const token = page.getByLabel('Write token');
  await expect(token).toHaveAttribute('type', 'password');
  await page.getByLabel('Show token').click();
  await expect(token).toHaveAttribute('type', 'text');
  await page.getByLabel('Hide token').click();
  await expect(token).toHaveAttribute('type', 'password');
});

test('offers retry and an empty state', async ({ page }) => {
  let attempts = 0;
  await page.route(pattern, route => route.fulfill(
    attempts++ ? { json: payload([]) } : { status: 503 },
  ));
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No illustrations yet.')).toBeVisible();
});

test('search, topics, sort and mobile layout', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.route(pattern, route => {
    const params = new URL(route.request().url()).searchParams;
    const items = [art, second].filter(item =>
      (!params.get('category') || params.get('category') === item.category) &&
      item.title.toLowerCase().includes(params.get('q')));
    if (params.get('sort') === 'title') items.reverse();
    return route.fulfill({ json: payload(items) });
  });
  await page.goto('/');
  await page.getByLabel('Sort illustrations').selectOption('title');
  await expect(page.locator('.caption').first()).toHaveText('Backup');
  await page.getByLabel('Filter by topic').filter({ visible: true }).selectOption('Privacy');
  await expect(page.locator('article')).toHaveCount(1);
  await page.keyboard.press('/');
  await expect(page.getByRole('searchbox')).toBeFocused();
  await page.getByRole('searchbox').fill('no matches');
  await expect(page.getByText('No matching illustrations')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('no matches');
  await page.getByText('Clear filters').click();
  await expect(page.locator('article')).toHaveCount(2);
  await page.getByLabel('Compact grid').click();
  await expect(page.locator('.gallery')).toHaveClass(/compact/);
  const contentWidth = await page.locator('html').evaluate(root => root.scrollWidth);
  expect(contentWidth).toBeLessThanOrEqual(page.viewportSize().width);
});

test('color, direct link, vector and PNG exports, saved ZIP and removal', async ({ page }) => {
  await page.route(pattern, route => {
    const params = new URL(route.request().url()).searchParams;
    return route.fulfill({ json: payload(params.get('ids') === '' ? [] : [art]) });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Blue' }).click();
  await page.getByLabel('Save Secure mail').click();
  await page.getByLabel('Open Secure mail').click();
  await page.reload();
  const modal = page.getByRole('dialog');
  await expect(modal).toBeVisible();
  const vector = await file(page, modal.getByText('Download SVG'));
  expect(vector.toString()).toContain('#4878f4');
  expect(vector.toString()).toContain('xmlns="http://www.w3.org/2000/svg"');
  await modal.getByText('PNG', { exact: true }).click();
  await modal.getByLabel('PNG width').selectOption('720');
  const png = await file(page, modal.getByText('Download PNG'));
  expect(png.readUInt32BE(16)).toBe(720);
  expect(png.readUInt32BE(20)).toBe(720);
  await page.keyboard.press('Escape');
  await page.getByRole('link', { name: /Saved 1/ }).click();
  const zip = unzipSync(await file(page, page.getByText('Download all')));
  expect(Object.keys(zip)).toEqual(['mail.svg', 'credits.txt']);
  await page.getByLabel('Save Secure mail').click();
  await expect(page.getByText('No saved illustrations yet')).toBeVisible();
});

test('editor handles rejected credentials and does not persist the token', async ({ page }) => {
  await page.route(pattern, route => route.fulfill({ json: payload([art]) }));
  await page.route('**/svgs/update/*', route => route.fulfill({ status: 401, json: { error: 'Authorization required' } }));
  await page.goto('/manage');
  await page.getByRole('button', { name: 'Secure mail' }).click();
  await page.getByLabel('Write token').fill('test-only');
  await page.getByText('Save illustration').click();
  await expect(page.getByRole('alert')).toContainText('incorrect');
  await page.reload();
  await expect(page.getByLabel('Write token')).toHaveValue('');
});

test('editor keeps local changes until the editor discards a stale draft', async ({ page }) => {
  const original = { ...art, etag: '"' + art._id + '-0"' };
  const updated = { ...art, title: 'Revised mail', etag: '"' + art._id + '-1"' };
  let current = original;
  let attemptedRevision;
  await page.route(pattern, route => route.fulfill({ json: payload([current]) }));
  await page.route('**/svgs/update/*', route => {
    attemptedRevision = route.request().headers()['if-match'];
    current = updated;
    return route.fulfill({ status: 412, json: { error: 'This illustration changed.' } });
  });
  await page.goto('/manage');
  await page.getByRole('button', { name: original.title }).click();
  const title = page.getByLabel('Title');
  await title.fill('Local draft');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'New illustration' }).click();
  await expect(title).toHaveValue('Local draft');
  await page.getByLabel('Write token').fill('test-only');
  await page.getByText('Save illustration').click();
  await expect(page.getByRole('alert')).toContainText('changed');
  expect(attemptedRevision).toBe(original.etag);
  await expect(title).toHaveValue('Local draft');
  await page.getByRole('button', { name: 'Discard draft and reload' }).click();
  await expect(title).toHaveValue(updated.title);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('saved items stay in sync across tabs and missing items can be removed', async ({ page, context }) => {
  let deleted = false;
  await context.route(pattern, route => {
    const ids = new URL(route.request().url()).searchParams.get('ids')?.split(',');
    const result = payload([art, second].filter(item =>
      (!ids || ids.includes(item._id)) && !(deleted && item === art)));
    if (deleted && ids?.includes(art._id)) result.unavailable = [art._id];
    return route.fulfill({ json: result });
  });
  await page.goto('/');
  const other = await context.newPage();
  await other.goto('/saved');
  await page.getByLabel('Save Secure mail').click();
  await expect(other.getByLabel('Open Secure mail')).toBeVisible();
  await page.getByLabel('Save Backup').click();
  await expect(other.getByLabel('Open Backup')).toBeVisible();
  deleted = true;
  await other.reload();
  await other.getByRole('button', { name: 'Remove unavailable bookmarks' }).click();
  await expect(other.getByLabel('Open Backup')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Saved 1' })).toBeVisible();
  await expect(page.getByLabel('Save Backup')).toHaveAttribute('aria-pressed', 'true');
});

test('a ZIP keeps its initial accent and includes every batch', async ({ page }) => {
  const items = Array.from({ length: 25 }, (_, i) => ({
    ...art, _id: String(i + 1).padStart(24, '0'), key: 'mail-' + i,
  }));
  await page.addInitScript(ids => globalThis.localStorage.setItem('illubridge:saved', JSON.stringify(ids)), items.map(item => item._id));
  let exporting = false;
  await page.route(pattern, async route => {
    const params = new URL(route.request().url()).searchParams;
    if (exporting && !params.has('page')) await page.getByLabel('Blue').click();
    const subset = items.filter(item => params.get('ids').split(',').includes(item._id));
    await route.fulfill({ json: payload(subset.slice(0, 24), subset.length) });
  });
  await page.goto('/saved');
  await expect(page.locator('article')).toHaveCount(24);
  exporting = true;
  const files = unzipSync(await file(page, page.getByText('Download all')));
  expect(Object.keys(files)).toHaveLength(26);
  expect(strFromU8(files['mail-24.svg'])).toContain('#ff6037');
});
