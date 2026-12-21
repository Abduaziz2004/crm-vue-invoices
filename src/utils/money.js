// Pul formatlash va summani so'z bilan yozish (hisob-fakturada talab qilinadi)
export const money = (n) => new Intl.NumberFormat('uz-UZ', { maximumFractionDigits: 0 }).format(n) + " so'm";

const ONES = ['', 'bir', 'ikki', 'uch', "to'rt", 'besh', 'olti', 'yetti', 'sakkiz', "to'qqiz"];
const TENS = ['', "o'n", 'yigirma', "o'ttiz", 'qirq', 'ellik', 'oltmish', 'yetmish', 'sakson', "to'qson"];
const SCALES = ['', 'ming', 'million', 'milliard'];

/** 0..999 sonini so'z bilan */
function chunk(n) {
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), o = n % 10;
  return [h ? `${ONES[h]} yuz` : '', TENS[t], ONES[o]].filter(Boolean).join(' ');
}

/** 1250000 -> "bir million ikki yuz ellik ming" */
export function amountInWords(num) {
  num = Math.round(num);
  if (num === 0) return 'nol';
  const parts = [];
  for (let i = 0; num > 0; i++, num = Math.floor(num / 1000)) {
    const c = num % 1000;
    if (c) parts.unshift(`${chunk(c)} ${SCALES[i]}`.trim());
  }
  return parts.join(' ');
}
