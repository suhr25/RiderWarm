import { test, expect } from '@playwright/test';
// Test-only browser permission states. No fictional shelters or ratings are supplied.
test('unconnected app states are honest and the map is usable', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Nearby places are on their way.' }),
  ).toBeVisible();
  await expect(page.locator('.find-button')).toHaveText('Explore the map');
  await expect(page.getByRole('button', { name: 'Tea & food', exact: true })).toBeDisabled();
  await page.locator('.setup-explore').click();
  await expect(page.locator('#rider-map')).toBeFocused();
  await page.locator('.setup-source').click();
  await expect(
    page.getByRole('heading', { name: 'A pause for the people who keep us moving.' }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.leaflet-container')).toBeVisible();
  await expect(page.locator('.spot-card')).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: '© OpenStreetMap contributors', exact: true }).first(),
  ).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
  const overflows = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  expect(overflows).toBe(false);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: testInfo.outputPath('home.png'), fullPage: true });
});
test('Hindi persists and contribution requires a location and photo', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Change language' }).click();
  await expect(page.locator('.find-button')).toHaveText('नक्शा देखें');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'hi');
  await page.getByRole('button', { name: 'नई जगह जोड़ें', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'थोड़ी गर्माहट बाँटें।' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'यह जगह जोड़ें', exact: true })).toBeDisabled();
  await expect(page.locator('input[capture="environment"]')).toHaveCount(1);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('add-spot-hi.png'), fullPage: true });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
});
test('coverage never displays a fabricated total when no API is configured', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Coverage', exact: true }).last().click();
  await expect(page.getByRole('heading', { name: 'Every spot has a source.' })).toBeVisible();
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Nearby places are on their way.' }),
  ).toBeVisible();
  await expect(page.locator('.coverage-total')).toHaveCount(0);
  await expect(page.locator('.state-list')).toHaveCount(0);
});
