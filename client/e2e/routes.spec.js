import { expect, test } from '@playwright/test';

const screens = [
  ['/', /^GovBench-Clinical: do safety checks/, 'Do safety checks make medical AI more accurate?'],
  ['/results', /^Results · GovBench-Clinical$/, 'Results'],
  ['/methodology', /^Methodology · /, 'Methodology'],
  ['/datasets', /^Datasets and licences · /, 'Datasets and licences'],
  ['/limitations', /^Limitations · /, 'Limitations'],
  ['/about', /^About this site · /, 'About this site'],
  ['/your-data', /^Your data · /, 'Your data'],
];

for (const [path, title, h1] of screens) {
  test(`deep link ${path} opens its own screen and survives a reload`, async ({ page }) => {
    const errors = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
    expect(await page.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
    expect(errors).toEqual([]);
  });
}

for (const path of ['/admin', '/login', '/no-such-page', '/workspace']) {
  test(`${path} is not a screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle('Page not found · GovBench-Clinical');
    await expect(page.getByRole('heading', { name: "There's nothing on this page" })).toBeVisible();
    await expect(page.getByRole('alert').locator('svg')).toHaveCount(1); // icon with the words, never colour alone
  });
}

test('menu links change the address, back works', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Datasets' }).click();
  await expect(page).toHaveURL(/\/datasets$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Datasets and licences' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: /Do safety checks/ })).toBeVisible();
});

test('no sign-in, no question box anywhere', async ({ page }) => {
  for (const [path] of screens) {
    await page.goto(path);
    await expect(page.locator('input, textarea, form')).toHaveCount(0);
    await expect(page.getByText(/log ?in|sign ?in|password/i)).toHaveCount(0);
  }
});

test('fonts and theme: Plex Sans for text, Plex Mono for numbers, dark mode persists', async ({ page }) => {
  await page.goto('/results');
  const font = (sel) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).fontFamily);
  expect(await font('body')).toMatch(/IBM Plex Sans/);
  expect(await font('td.n')).toMatch(/IBM Plex Mono/);
  await page.getByRole('radio', { name: 'Dark' }).click();
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(17, 19, 23)');
  page.once('dialog', (d) => d.accept());
  await page.goto('/your-data');
  await page.getByRole('button', { name: 'Delete all GovBench data in this browser' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.reload();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(247, 247, 245)');
});
