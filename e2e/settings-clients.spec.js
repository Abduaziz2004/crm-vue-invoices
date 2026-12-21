// Mijozlar bazasi va sozlamalar (rekvizitlar, zaxira nusxa)
import { readFile } from 'node:fs/promises';
import { expect, test } from './fixtures.js';

test('mijoz qo\'shish, STIR validatsiyasi va tahrirlash', async ({ page }) => {
  await page.goto('/#/clients');
  await page.getByTestId('new-client').click();
  const dlg = page.locator('dialog[open]');
  await dlg.getByTestId('c-name').fill('Texnopark MChJ');
  await dlg.getByLabel('STIR').fill('123');
  await dlg.getByRole('button', { name: 'Saqlash' }).click();
  await expect(dlg.getByText('STIR 9 ta raqam')).toBeVisible();

  await dlg.getByLabel('STIR').fill('301234567'); // Korzinka'ning STIR'i
  await dlg.getByRole('button', { name: 'Saqlash' }).click();
  await expect(dlg.getByText(/Korzinka/)).toBeVisible();

  await dlg.getByLabel('STIR').fill('311112222');
  await dlg.getByLabel('Telefon').fill('+998 90 111 22 33');
  await dlg.getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);

  await page.getByLabel('Mijozlarni qidirish').fill('texno');
  await expect(page.getByTestId('client-row')).toHaveCount(1);
  await expect(page.getByTestId('client-row')).toContainText('+998 90 111 22 33');
});

test('rekvizitlar blankda chiqadi; zaxira nusxa eksport/import', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByLabel('Nomi').fill('Mening Kompaniyam MChJ');
  await page.getByLabel('Raqam prefiksi').fill('SF');
  await page.getByRole('button', { name: 'Saqlash' }).click();
  await expect(page.getByText('Sozlamalar saqlandi')).toBeVisible();

  await page.goto('/#/invoices/new');
  await expect(page.getByTestId('f-number')).toHaveValue('SF-2026-001');
  await expect(page.getByTestId('invoice-paper')).toContainText('Mening Kompaniyam MChJ');

  // Eksport
  await page.goto('/#/settings');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /JSON yuklab olish/ }).click()]);
  const backup = await readFile(await download.path(), 'utf8');
  expect(JSON.parse(backup)).toMatchObject({ version: 2, settings: { prefix: 'SF' } });

  // Demo'ni tiklash → import bilan sozlamalar qaytadi
  page.on('dialog', (d) => d.accept());
  await page.getByRole('button', { name: /Demo/ }).click();
  await expect(page.getByLabel('Raqam prefiksi')).toHaveValue('INV');
  await page.locator('input[type=file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByText("Ma'lumotlar tiklandi")).toBeVisible();
  await expect(page.getByLabel('Raqam prefiksi')).toHaveValue('SF');

  // Buzilgan fayl — xato xabari, ma'lumot o'zgarmaydi
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"invoices":1}') });
  await expect(page.locator('.toast.error')).toBeVisible();
  await expect(page.getByLabel('Raqam prefiksi')).toHaveValue('SF');
});
