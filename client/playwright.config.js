import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against the production build (vite preview). Vite preview answers every path with the app, so
// the 404 status codes are checked on the live Worker with curl instead (docs/AUDIT.md).
// Device matrix: 9 profiles (iPhones and iPads run in WebKit, Pixel/Galaxy and desktops in Chromium) plus Firefox.
// Firefox does not start on the maintainer's Mac, so it is added only with FIREFOX=1 (its own GitHub Actions job).
const PORT = 4319;
const D = (name, device) => ({ name, use: { ...device } });

export default defineConfig({
  testDir: 'e2e',
  retries: 0, // a flaky test should fail loudly, not pass on a second try
  reporter: [['list'], ['junit', { outputFile: 'test-results/junit-e2e.xml' }]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  projects: [
    D('desktop', devices['Desktop Chrome']), // 1280x720; also the visual-regression project
    D('mobile', devices['Pixel 7']),
    D('iphone-se', devices['iPhone SE']),
    D('iphone-15', devices['iPhone 15']),
    D('galaxy-s9', devices['Galaxy S9+']),
    D('ipad', devices['iPad (gen 7)']),
    D('ipad-landscape', devices['iPad (gen 7) landscape']),
    D('1366x768', { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } }),
    D('1920x1080', { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } }),
    D('2560x1440', { ...devices['Desktop Chrome'], viewport: { width: 2560, height: 1440 } }),
    D('webkit', devices['Desktop Safari']),
    ...(process.env.FIREFOX ? [D('firefox', devices['Desktop Firefox'])] : []),
  ],
  webServer: { command: `npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`, url: `http://127.0.0.1:${PORT}/`, reuseExistingServer: !process.env.CI },
});
