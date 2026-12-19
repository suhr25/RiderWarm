import { test, expect } from '@playwright/test';
import first from '../fixtures/brookefield-page.json';
import second from '../fixtures/brookefield-page-2.json';
import anchor from '../../infra/seed/enrichment/brookefield-bengaluru/report.json';

// Read-only captures of real OSM/DynamoDB responses. Isolated browser fixtures never write to production.
test.use({
  geolocation: { latitude: anchor.lat, longitude: anchor.lng },
  permissions: ['geolocation'],
});
for (const language of ['en', 'hi']) {
  test(`populated ${language} cards keep text inside non-shrinking rows, including after pagination`, async ({
    page,
  }, testInfo) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    if (language === 'hi')
      await page.addInitScript(() => localStorage.setItem('riderwarm-locale', 'hi'));
    await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort());
    await page.route('https://riderwarm-layout.invalid/**', (route) => {
      const url = new URL(route.request().url());
      if (route.request().method() !== 'GET')
        return route.fulfill({ status: 405, body: 'Read-only test' });
      if (url.pathname === '/status') return route.fulfill({ json: { photo_uploads: false } });
      if (url.pathname === '/shelters/nearby')
        return route.fulfill({ json: url.searchParams.get('offset') === '20' ? second : first });
      return route.fulfill({ status: 404, body: 'No fixture' });
    });
    await page.goto('/');
    await expect(page.locator('.find-button')).toBeEnabled();
    await page.locator('.find-button').click();
    await expect(page.locator('.spot-card')).toHaveCount(first.shelters.length);
    await expect(page.locator('.warm-cluster').first()).toBeVisible();
    expect(
      await page.locator('.find-button').evaluate((button) => getComputedStyle(button).position),
    ).not.toBe('fixed');
    await page.locator('.spot-list').scrollIntoViewIfNeeded();
    const assertLayout = async () => {
      const metrics = await page.locator('.spot-list').evaluate((list) => {
        const cards = Array.from(list.querySelectorAll<HTMLElement>('.spot-card'));
        const problems: string[] = [];
        cards.forEach((card, i) => {
          const box = card.getBoundingClientRect();
          if (box.height < 130) problems.push(`Card ${i} shrank to ${box.height}`);
          const rows = Array.from(card.querySelector('.spot-copy')!.children).map((el) =>
            el.getBoundingClientRect(),
          );
          rows.forEach((row, j) => {
            if (
              row.top < box.top ||
              row.bottom > box.bottom + 1 ||
              row.left < box.left ||
              row.right > box.right + 1
            )
              problems.push(`Card ${i} row ${j} overflow`);
            if (j && row.top < rows[j - 1].bottom - 1) problems.push(`Card ${i} overlapping text`);
          });
          if (i && box.top < cards[i - 1].getBoundingClientRect().bottom + 6)
            problems.push(`Card ${i} overlaps previous card`);
        });
        return {
          problems,
          scroll: list.scrollHeight,
          height: list.clientHeight,
          viewportOverflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(metrics.problems).toEqual([]);
      expect(metrics.scroll).toBeGreaterThan(metrics.height);
      expect(metrics.viewportOverflow).toBe(false);
    };
    await assertLayout();
    expect(pageErrors).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath(`results-${language}.png`), fullPage: true });
    await page
      .getByRole('button', { name: language === 'hi' ? 'और जगहें दिखाएँ' : 'Show more places' })
      .click();
    await expect(page.locator('.spot-card')).toHaveCount(
      first.shelters.length + second.shelters.length,
    );
    await assertLayout();
    await page.addStyleTag({ content: '.spot-list{width:260px;max-width:100%}' });
    await assertLayout();
  });
}
