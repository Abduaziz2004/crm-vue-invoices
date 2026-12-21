// Asosiy biznes jarayon: hisob yaratish → qisman to'lov → to'liq to'lov → hisobotlarda aks etish
import { readFile } from 'node:fs/promises';
import { expect, test } from './fixtures.js';

test('hisob-faktura yaratish, qisman va to\'liq to\'lov', async ({ page }) => {
  await page.goto('/#/invoices/new');

  // Bo'sh formani saqlab bo'lmaydi — maydon ostida xato
  await page.getByTestId('save').click();
  await expect(page.getByText('Mijoz nomini kiriting')).toBeVisible();

  // Mavjud mijozni tanlash STIR'ni avtomatik to'ldiradi
  await page.getByTestId('f-client').fill('Artel Electronics');
  await page.getByTestId('f-client').blur();
  await expect(page.getByTestId('f-inn')).toHaveValue('302223344');

  const row = page.getByTestId('item-row').first();
  await row.getByLabel('1-qator nomi').fill('CRM joriy qilish');
  await row.getByLabel('Soni').fill('2');
  await row.getByLabel('Narxi').fill('5000000');
  await page.getByTestId('add-item').click();
  const row2 = page.getByTestId('item-row').nth(1);
  await row2.getByLabel('2-qator nomi').fill('Server ijarasi');
  await row2.getByLabel('Narxi').fill('900000');
  await row2.getByLabel('QQS stavkasi').selectOption('0');

  // Jonli ko'rinish: 10 000 000 + 12% + 900 000 (QQSsiz)
  await expect(page.getByTestId('paper-total')).toHaveText("12 100 000 so'm");
  await expect(page.getByTestId('invoice-paper')).toContainText("o'n ikki million bir yuz ming so'm");

  await page.getByTestId('save').click();
  await expect(page).toHaveURL(/#\/invoices\/\d+$/);
  await expect(page.getByText('Hisob-faktura saqlandi')).toBeVisible();
  await expect(page.locator('.detail-title .badge')).toHaveText('Yuborilgan');

  // Qisman to'lov
  await page.getByTestId('add-payment').click();
  await expect(page.getByTestId('pay-amount')).toHaveValue('12100000');
  await page.getByTestId('pay-amount').fill('5000000');
  await page.getByLabel('Usul').selectOption('payme');
  await page.getByTestId('pay-submit').click();
  await expect(page.locator('.detail-title .badge')).toHaveText("Qisman to'langan");
  await expect(page.getByTestId('balance')).toHaveText("7 100 000 so'm");

  // Ortiqcha to'lov rad etiladi
  await page.getByTestId('add-payment').click();
  await page.getByTestId('pay-amount').fill('8000000');
  await page.getByTestId('pay-submit').click();
  await expect(page.getByRole('alert')).toContainText('ortiq');

  // To'liq to'lov
  await page.getByRole('button', { name: "To'liq" }).click();
  await page.getByTestId('pay-submit').click();
  await expect(page.locator('.detail-title .badge')).toHaveText("To'langan");
  await expect(page.getByTestId('invoice-paper')).toContainText("TO'LANGAN");
  await expect(page.getByTestId('payment')).toHaveCount(2);
  await expect(page.locator('.timeline li')).toHaveCount(3);

  // Sahifa qayta yuklansa ham ma'lumot saqlanadi (localStorage)
  await page.reload();
  await expect(page.locator('.detail-title .badge')).toHaveText("To'langan");
});

test('qoralama → yuborish → nusxa olish', async ({ page }) => {
  await page.goto('/#/invoices/new');
  await page.getByTestId('f-client').fill('Yangi Startap MChJ');
  await page.getByLabel('1-qator nomi').fill('Dizayn');
  await page.getByLabel('Narxi').fill('3000000');
  await page.getByTestId('save-draft').click();

  await expect(page.locator('.detail-title .badge')).toHaveText('Qoralama');
  await expect(page.getByTestId('invoice-paper')).toContainText('QORALAMA');
  await expect(page.getByTestId('add-payment')).toHaveCount(0); // qoralamaga to'lov yo'q

  await page.getByTestId('send').click();
  await expect(page.locator('.detail-title .badge')).toHaveText('Yuborilgan');

  const number = await page.locator('.detail-title h1').textContent();
  await page.getByTestId('duplicate').click();
  await expect(page).toHaveURL(/\/edit$/);
  await expect(page.getByTestId('f-number')).not.toHaveValue(number);
  await expect(page.getByTestId('f-client')).toHaveValue('Yangi Startap MChJ');

  // Yangi mijoz bazaga avtomatik qo'shilgan
  await page.goto('/#/clients');
  await expect(page.getByTestId('client-row').filter({ hasText: 'Yangi Startap MChJ' })).toBeVisible();
});

test('ro\'yxat: filtr, qidiruv, URL holati va CSV eksport', async ({ page }) => {
  await page.goto('/#/invoices');
  await page.getByRole('tab', { name: /Muddati o'tgan/ }).click();
  await expect(page).toHaveURL(/status=overdue/);
  const rows = page.getByTestId('invoice-row');
  await expect(rows.first()).toBeVisible();
  for (const badge of await rows.locator('.badge').allTextContents()) expect(badge).toBe("Muddati o'tgan");

  await page.reload(); // filtr URL'da saqlangan
  await expect(page.getByRole('tab', { name: /Muddati o'tgan/ })).toHaveAttribute('aria-selected', 'true');

  await page.getByRole('tab', { name: /Barchasi/ }).click();
  await page.getByLabel('Qidirish').fill('uzum');
  await expect(page).toHaveURL(/q=uzum/);
  await expect(rows).not.toHaveCount(0);
  for (const t of await rows.allTextContents()) expect(t).toContain('Uzum Market');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /CSV/ }).click()]);
  expect(download.suggestedFilename()).toBe('hisob-fakturalar-2026-12-22.csv');
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv.charCodeAt(0)).toBe(0xfeff); // Excel uchun BOM
  expect(csv).toContain('Raqam;Sana;Muddat;Mijoz');
  expect(csv).toContain('Uzum Market');
  expect(csv).not.toContain('Korzinka');
});

test('dashboard: KPI, grafik va qarzdordan filtrlangan ro\'yxatga o\'tish', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('kpi-outstanding')).toContainText('mln');
  await expect(page.locator('.chart rect.bar')).toHaveCount(12);
  await expect(page.locator('.aging li')).toHaveCount(5);

  const debtor = page.locator('.debtors a').first();
  const name = await debtor.textContent();
  await debtor.click();
  await expect(page).toHaveURL(/client=\d+/);
  await expect(page.locator('.chip.active')).toContainText(name);
  for (const t of await page.getByTestId('invoice-row').allTextContents()) expect(t).toContain(name);
});

test('chop etish: faqat blank chiqadi', async ({ page }) => {
  await page.goto('/#/invoices/1');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.sidebar')).toBeHidden();
  await expect(page.locator('.detail-side')).toBeHidden();
  await expect(page.getByTestId('invoice-paper')).toBeVisible();
});
