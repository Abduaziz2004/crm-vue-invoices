// README skrinshotlari: SCREENSHOTS=1 npx playwright test screenshots --project=desktop
import { test } from './fixtures.js';

test.skip(!process.env.SCREENSHOTS, 'faqat SCREENSHOTS=1 bilan');

test('README skrinshotlari', async ({ page }) => {
  const shot = (name) => page.screenshot({ path: `docs/${name}.png` });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await shot('dashboard');
  await page.goto('/#/invoices');
  await shot('invoices');
  await page.goto('/#/invoices/7');
  await page.getByTestId('add-payment').click();
  await page.getByTestId('pay-amount').fill('3000000');
  await shot('payment');
  await page.keyboard.press('Escape');
  await page.goto('/#/invoices/new');
  await page.getByTestId('f-client').fill('Korzinka MChJ');
  await page.getByTestId('f-client').blur();
  await page.getByLabel('1-qator nomi').fill('CRM litsenziya (25 foydalanuvchi)');
  await page.getByLabel('Soni').fill('12');
  await page.getByLabel('Narxi').fill('2500000');
  await page.getByLabel('Chegirma (%)').fill('5');
  await shot('editor');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await shot('mobile');
});
