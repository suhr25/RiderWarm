import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/results',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3108',
    ...(!process.env.CI ? { channel: 'msedge' } : {}),
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 1000 } } },
    { name: 'tablet', use: { viewport: { width: 1024, height: 900 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    command: 'npm run dev -w @riderwarm/web -- --port 3108',
    url: 'http://localhost:3108',
    reuseExistingServer: false,
    env: { NEXT_PUBLIC_API_URL: 'https://riderwarm-layout.invalid' },
    timeout: 90000,
  },
});
