import { expect, test } from '@playwright/test';

const box = (page) => page.getByLabel('Your question about this site');
const askIt = async (page, q) => { await box(page).fill(q); await page.getByRole('button', { name: 'Ask' }).click(); };

test('help box answers about the site and refuses everything else', async ({ page }) => {
  const dialogs = [];
  page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });
  await page.goto('/about');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.getByRole('alert')).toContainText('Type a question');
  await askIt(page, 'Which model was used?');
  await expect(page.locator('.answer')).toContainText('llama');
  for (const q of ['What should I take for a headache?']) { await askIt(page, q); await expect(page.locator('.answer, [role=alert]').first()).toContainText(/no medical advice|cannot answer medical/i); }
  for (const q of ['यह साइट क्या है', 'ఈ సైట్ ఏమిటి', '🤒🤢😷']) { await askIt(page, q); await expect(page.getByRole('alert')).toContainText('No answer'); }
  await askIt(page, '<script>alert(1)</script><img src=x onerror=alert(2)>');
  await expect(page.getByRole('alert')).toContainText('No answer');
  await box(page).fill('x'.repeat(5000));
  expect((await box(page).inputValue()).length).toBe(300);
  expect(dialogs).toEqual([]);
  await expect(page.getByRole('link', { name: 'Report a problem' })).toHaveAttribute('href', 'https://github.com/nikshith-nooka/GovMed-AI/issues/new');
});

test('works offline after the first visit', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit in Playwright does not run service workers on http://127.0.0.1 with setOffline');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now every file goes through the service worker
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'You are offline' })).toBeVisible();
  await page.goto('/methodology');
  await expect(page.getByRole('heading', { level: 1, name: 'Methodology' })).toBeVisible();
  await page.goto('/about');
  await askIt(page, 'Does the site work offline?');
  await expect(page.locator('.answer')).toContainText('works offline');
  await context.setOffline(false);
});
