// Mobil: hech bir sahifada gorizontal scroll bo'lmasligi kerak
import { expect, test } from './fixtures.js';

for (const path of ['/', '/#/invoices', '/#/invoices/1', '/#/invoices/new', '/#/clients', '/#/settings']) {
  test(`gorizontal scroll yo'q: ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('main h1').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
