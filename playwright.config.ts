import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  use: {
    baseURL: 'http://localhost:3107',
    ...(!process.env.CI ? { channel: 'msedge' } : {}),
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: {
    env: { NEXT_PUBLIC_API_URL: '' },
    command: 'npm run dev -w @riderwarm/web -- --port 3107',
    url: 'http://localhost:3107',
    reuseExistingServer: false,
    timeout: 60000,
  },
});
