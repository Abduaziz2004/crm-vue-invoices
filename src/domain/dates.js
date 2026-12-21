// =============================================================
// Sanalar "YYYY-MM-DD" satri ko'rinishida saqlanadi va solishtiriladi.
//
// `new Date().toISOString().slice(0,10)` XATO: u UTC sanani beradi.
// Toshkentda (UTC+5) soat 00:00–05:00 oralig'ida u kechagi kunni
// qaytaradi va hisob-faktura "muddati o'tgan" bo'lib qoladi.
// Shuning uchun mahalliy vaqt bo'yicha formatlaymiz.
// =============================================================

const pad = (n) => String(n).padStart(2, '0');

/** Date → "YYYY-MM-DD" (mahalliy vaqt zonasi bo'yicha) */
export const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayISO = () => toISODate(new Date());

/** "2026-12-01" + 14 → "2026-12-15" (oy/yil chegarasidan to'g'ri o'tadi) */
export function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number);
  return toISODate(new Date(y, m - 1, d + days));
}

/** Ikki sana orasidagi kunlar (b − a). Soat mintaqasi/yozgi vaqtdan qat'i nazar butun son. */
export function daysBetween(a, b) {
  const utc = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(b) - utc(a)) / 864e5);
}

export const isValidISODate = (s) =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toISODate(new Date(`${s}T00:00:00`)) === s;

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

/** "2026-12-05" → "5-dek 2026" */
export function formatDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return `${d}-${MONTHS[m - 1]} ${y}`;
}

/** "2026-12" → "dek" (grafik o'qi uchun) */
export const monthLabel = (ym) => MONTHS[Number(ym.slice(5, 7)) - 1];
