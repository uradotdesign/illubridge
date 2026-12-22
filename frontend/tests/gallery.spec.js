import { test, expect } from '@playwright/test';

test('renders standalone images, appends pages and navigates', async ({ page }) => {
  const svg = '<svg viewBox="0 0 10 10"><circle r="3" fill="#123456"/></svg>';
  await page.route('**/svgs', route => route.fulfill({
    json: [{ _id: 'legacy' }, { _id: 'one', svg }],
    headers: { 'X-Next-Cursor': 'one' },
  }));
  await page.route('**/svgs?after=one', route => route.fulfill({
    json: [{ _id: 'two', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="5" height="5"/>' }],
  }));
  await page.goto('/');
  const images = page.getByRole('img');
  await expect(images).toHaveCount(1);
  await expect.poll(() => images.first().evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('main svg')).toHaveCount(0);
  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(images).toHaveCount(2);
  await expect(images.last()).toHaveJSProperty('naturalWidth', 5);
  await expect(page.getByRole('button')).toHaveCount(0);
  await page.getByRole('link', { name: 'About' }).click();
  await expect(page.getByRole('heading')).toBeVisible();
});

test('offers retry after a failed request and displays the empty state', async ({ page }) => {
  let attempts = 0;
  await page.route('**/svgs', route => route.fulfill(
    attempts++ ? { json: [] } : { status: 503 },
  ));
  await page.goto('/');
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('No illustrations yet.')).toBeVisible();
});
