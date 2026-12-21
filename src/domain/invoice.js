// =============================================================
// Hisob-faktura biznes qoidalari — SOF funksiyalar.
//
// Bu fayl Vue, Pinia va localStorage haqida hech narsa bilmaydi:
// shuning uchun uni alohida testlash oson va xuddi shu mantiqni
// keyinchalik backend'ga (Node/NestJS) ko'chirish mumkin.
// =============================================================
import { roundSom } from './money.js';
import { addDays, daysBetween, isValidISODate } from './dates.js';

/**
 * Chuqur nusxa. structuredClone Vue/Pinia reactive Proxy'larini nusxalay
 * olmaydi (DataCloneError), ma'lumotlarimiz esa sof JSON — shuning uchun JSON.
 */
export const clone = (x) => JSON.parse(JSON.stringify(x));

export const VAT_RATES = [0, 12]; // QQSsiz va standart 12% stavka (O'zbekiston)
export const UNITS = ['dona', 'soat', 'oy', 'xizmat', 'kg', 'litsenziya'];
export const PAYMENT_METHODS = { bank: "Bank o'tkazmasi", cash: 'Naqd', click: 'Click', payme: 'Payme', card: 'Karta' };

/**
 * Status ikki xil:
 *  - qo'lda qo'yiladigan: draft (qoralama), sent (yuborilgan), cancelled (bekor qilingan)
 *  - hisoblanadigan: partial, paid, overdue — to'lovlar va sanadan kelib chiqadi.
 * Hisoblanadigan statusni bazaga yozmaymiz: aks holda "to'landi" deb
 * belgilangan hisob keyin to'lov o'chirilganda noto'g'ri holatda qolardi.
 */
export const STATUS_LABELS = {
  draft: 'Qoralama',
  sent: 'Yuborilgan',
  partial: "Qisman to'langan",
  paid: "To'langan",
  overdue: "Muddati o'tgan",
  cancelled: 'Bekor qilingan',
};

/** Bitta qator: chegirma qatorga qo'llanadi, keyin QQS. Har bosqich butun so'mga yaxlitlanadi. */
export function calcLine(item, discountPct = 0) {
  const gross = roundSom(item.qty * item.price);
  const discount = roundSom((gross * discountPct) / 100);
  const net = gross - discount;
  const vat = roundSom((net * (item.vatRate ?? 0)) / 100);
  return { gross, discount, net, vat, total: net + vat };
}

/** Hisob-faktura jamlari. Qatorlar yig'indisi = jami (yaxlitlash farqi yo'qoladi). */
export function calcTotals(inv) {
  const t = { subtotal: 0, discount: 0, net: 0, vat: 0, total: 0, vatByRate: {} };
  for (const item of inv.items) {
    const l = calcLine(item, inv.discount);
    t.subtotal += l.gross;
    t.discount += l.discount;
    t.net += l.net;
    t.vat += l.vat;
    t.total += l.total;
    if (item.vatRate) t.vatByRate[item.vatRate] = (t.vatByRate[item.vatRate] ?? 0) + l.vat;
  }
  return t;
}

export const paidAmount = (inv) => (inv.payments ?? []).reduce((s, p) => s + p.amount, 0);

/** Hisob-faktura holatini sanaga nisbatan aniqlash (today — "YYYY-MM-DD") */
export function deriveStatus(inv, today, total = calcTotals(inv).total) {
  if (inv.status === 'cancelled' || inv.status === 'draft') return inv.status;
  const paid = paidAmount(inv);
  if (total > 0 && paid >= total) return 'paid';
  if (inv.due < today) return 'overdue';
  return paid > 0 ? 'partial' : 'sent';
}

/** Ro'yxat va hisobotlar uchun: hisob-faktura + barcha hisoblangan maydonlar */
export function enrich(inv, today) {
  const totals = calcTotals(inv);
  const paid = paidAmount(inv);
  const status = deriveStatus(inv, today, totals.total);
  const open = status !== 'paid' && status !== 'cancelled' && status !== 'draft';
  return {
    ...inv,
    ...totals,
    paid,
    balance: open ? totals.total - paid : 0,
    status,
    daysOverdue: status === 'overdue' ? daysBetween(inv.due, today) : 0,
  };
}

/**
 * Keyingi raqam: shu yil va prefiks bo'yicha ENG KATTA tartib raqamidan +1.
 * (v1'da `list.length + 1` edi — bitta hisob o'chirilsa raqamlar takrorlanardi.)
 */
export function nextNumber(invoices, { prefix = 'INV', year = new Date().getFullYear() } = {}) {
  const re = new RegExp(`^${escapeRe(prefix)}-${year}-(\\d+)$`);
  const max = invoices.reduce((m, inv) => {
    const hit = re.exec(inv.number);
    return hit ? Math.max(m, Number(hit[1])) : m;
  }, 0);
  return `${prefix}-${year}-${String(max + 1).padStart(3, '0')}`;
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** STIR (INN): yuridik shaxs uchun 9 raqam. Bo'sh bo'lishi mumkin (jismoniy shaxs). */
export const isValidInn = (inn) => !inn || /^\d{9}$/.test(inn);

/**
 * Saqlashdan oldingi tekshiruv. Xatolar maydon bo'yicha qaytadi,
 * shunda forma har bir maydon ostida aniq xabar ko'rsatadi.
 * @returns {Record<string,string>} bo'sh obyekt — xato yo'q
 */
export function validateInvoice(inv, { existingNumbers = [] } = {}) {
  const e = {};
  if (!inv.number?.trim()) e.number = 'Raqam kiritilmagan';
  else if (existingNumbers.includes(inv.number.trim())) e.number = 'Bu raqam allaqachon mavjud';
  if (!inv.client?.name?.trim()) e.client = 'Mijoz nomini kiriting';
  if (!isValidInn(inv.client?.inn)) e.inn = 'STIR 9 ta raqamdan iborat';
  if (!isValidISODate(inv.date)) e.date = 'Sana noto\'g\'ri';
  if (!isValidISODate(inv.due)) e.due = 'Muddat noto\'g\'ri';
  else if (inv.due < inv.date) e.due = 'Muddat hisob sanasidan oldin bo\'lmasin';
  if (!(inv.discount >= 0 && inv.discount <= 100)) e.discount = 'Chegirma 0–100% oralig\'ida';
  if (!inv.items?.length) e.items = 'Kamida bitta qator kerak';
  (inv.items ?? []).forEach((it, i) => {
    if (!it.name?.trim()) e[`items.${i}.name`] = 'Nomi kiritilmagan';
    if (!(it.qty > 0)) e[`items.${i}.qty`] = '> 0';
    if (!(it.price >= 0)) e[`items.${i}.price`] = '≥ 0';
    if (!VAT_RATES.includes(it.vatRate)) e[`items.${i}.vatRate`] = 'Stavka noto\'g\'ri';
  });
  return e;
}

/**
 * To'lov qo'shishdan oldingi tekshiruv: ortiqcha to'lov va bekor qilingan
 * hisobga to'lov qabul qilinmaydi.
 */
export function validatePayment(inv, payment, today) {
  const { total } = calcTotals(inv);
  const balance = total - paidAmount(inv);
  if (inv.status === 'cancelled') return 'Bekor qilingan hisobga to\'lov qabul qilinmaydi';
  if (inv.status === 'draft') return 'Avval hisob-fakturani yuboring';
  if (!Number.isInteger(payment.amount) || payment.amount <= 0) return 'Summa musbat butun son bo\'lsin';
  if (payment.amount > balance) return `Qoldiqdan (${balance}) ortiq to'lov`;
  if (!isValidISODate(payment.date)) return 'Sana noto\'g\'ri';
  if (payment.date > today) return 'Kelajakdagi sana bilan to\'lov kiritilmaydi';
  if (payment.date < inv.date) return 'To\'lov hisob sanasidan oldin bo\'lmasin';
  if (!PAYMENT_METHODS[payment.method]) return 'To\'lov usuli noto\'g\'ri';
  return null;
}

/** Nusxa olish: yangi raqam, bugungi sana, to'lovlar va tarixsiz qoralama */
export function duplicateInvoice(inv, { number, today, termDays }) {
  const copy = clone(inv);
  delete copy.id;
  return {
    ...copy,
    number,
    date: today,
    due: addDays(today, termDays),
    status: 'draft',
    payments: [],
    history: [],
  };
}

/** Yangi bo'sh qator */
export const emptyItem = (vatRate = 12) => ({ name: '', unit: 'xizmat', qty: 1, price: 0, vatRate });
