// =============================================================
// Pul bilan ishlash: barcha summalar BUTUN so'mda saqlanadi.
//
// Nega float emas? 0.1 + 0.2 !== 0.3. Hisob-fakturada bitta tiyinlik
// farq ham soliq hisobotida nomuvofiqlik beradi, shuning uchun har bir
// qator alohida yaxlitlanadi va keyin butun sonlar qo'shiladi
// (elektron hisob-faktura tizimlari ham aynan shunday hisoblaydi).
// =============================================================

/** Bank yaxlitlashi emas, oddiy matematik yaxlitlash (0.5 → 1), manfiy sonlar uchun simmetrik */
export const roundSom = (n) => Math.sign(n) * Math.round(Math.abs(n));

/**
 * 1250000 → "1 250 000 so'm".
 * Intl.NumberFormat o'rniga oddiy probel: brauzerlar har xil bo'shliq
 * belgisi (U+202F, U+00A0) qo'yadi, CSV va testlarda bu muammo tug'diradi.
 */
export function formatNumber(n) {
  const sign = n < 0 ? '−' : '';
  return sign + String(Math.abs(roundSom(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export const money = (n) => `${formatNumber(n)} so'm`;

/** Kichik kartalar uchun: 12 500 000 → "12,5 mln" */
export function compactMoney(n) {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${trim(n / 1e9)} mlrd`;
  if (abs >= 1e6) return `${trim(n / 1e6)} mln`;
  if (abs >= 1e3) return `${trim(n / 1e3)} ming`;
  return String(roundSom(n));
}
const trim = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');

// ---------------- Summani so'z bilan yozish ----------------
// Hisob-faktura va dalolatnomalarda jami summa so'z bilan ham yozilishi shart.

const ONES = ['', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"];
const TENS = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];
const SCALES = ['', 'ming', 'million', 'milliard', 'trillion'];

/** 0..999 → so'zlar ("bir yuz yigirma uch") */
function triad(n) {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  return [h ? `${ONES[h]} yuz` : '', TENS[t], ONES[o]].filter(Boolean).join(' ');
}

/** 1250000 → "bir million ikki yuz ellik ming" */
export function amountInWords(value) {
  let num = Math.abs(roundSom(value));
  if (!Number.isFinite(num)) throw new RangeError('Summa son bo\'lishi kerak');
  if (num === 0) return 'nol';
  if (num >= 1e15) throw new RangeError('Summa juda katta');

  const parts = [];
  for (let i = 0; num > 0; i++, num = Math.floor(num / 1000)) {
    const c = num % 1000;
    if (c) parts.unshift(`${triad(c)} ${SCALES[i]}`.trim());
  }
  return (value < 0 ? 'minus ' : '') + parts.join(' ');
}
