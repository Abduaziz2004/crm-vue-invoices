// Umumiy sozlama: har bir test toza localStorage va belgilangan sana bilan boshlanadi
import { test as base, expect } from '@playwright/test';

export const TODAY = new Date('2026-12-22T10:00:00+05:00');

export const test = base.extend({
  page: async ({ page }, use) => {
    // Faqat Date belgilanadi; setTimeout/animatsiyalar odatdagidek ishlaydi
    await page.clock.setFixedTime(TODAY);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await use(page);
    expect(errors, 'brauzer konsolida xato bo\'lmasligi kerak').toEqual([]);
  },
});
export { expect };
