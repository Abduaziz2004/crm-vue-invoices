// =============================================================
// CSV eksport — Excel'da to'g'ri ochilishi uchun:
//  * UTF-8 BOM (aks holda Excel o'zbekcha harflarni buzadi)
//  * ";" ajratgich (MDH hududidagi Excel sozlamalari uchun standart)
//  * maydonlar RFC 4180 bo'yicha qo'shtirnoqqa olinadi
//  * "=", "+", "-", "@" bilan boshlanadigan qiymatlar oldiga ' qo'yiladi —
//    CSV injection (Excel formulasi sifatida bajarilishi) himoyasi
// =============================================================
import { STATUS_LABELS } from './invoice.js';

export function csvCell(v) {
  let s = v == null ? '' : String(v);
  // Faqat matnlar: raqamlar (masalan, manfiy summa) o'zgarmaydi
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (rows) => '\uFEFF' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');

/** Ro'yxatdagi (filtrlangan) hisob-fakturalar → CSV matni */
export function invoicesToCsv(invoices) {
  const head = ['Raqam', 'Sana', 'Muddat', 'Mijoz', 'STIR', 'Summa (QQSsiz)', 'QQS', 'Jami', "To'langan", 'Qoldiq', 'Status'];
  const rows = invoices.map((i) => [
    i.number, i.date, i.due, i.client.name, i.client.inn, i.net, i.vat, i.total, i.paid, i.balance, STATUS_LABELS[i.status],
  ]);
  return toCsv([head, ...rows]);
}
