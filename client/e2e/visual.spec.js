import { expect, test } from '@playwright/test';

// Visual regression on four key screens, desktop Chromium only (baselines are made on Linux, as in CI:
// docker run mcr.microsoft.com/playwright:v1.66.0-noble ... --update-snapshots).
for (const [name, path, scheme] of [['overview', '/', 'light'], ['results', '/results', 'light'], ['about', '/about', 'dark'], ['not-found', '/nope', 'light']]) {
  test(`visual: ${name} (${scheme})`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop' || process.platform !== 'linux', 'baselines exist for Linux desktop Chromium');
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
  });
}
