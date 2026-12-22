import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { URL } from 'node:url';
import { unzipSync } from 'fflate';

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
