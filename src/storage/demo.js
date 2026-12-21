// =============================================================
// Demo ma'lumotlar — BUGUNGI sanaga nisbatan yaratiladi, shuning uchun
// dashboard har doim "jonli" ko'rinadi: oxirgi 6 oy tushumi, muddati
// o'tgan, qisman to'langan va yaqinda to'lanishi kerak bo'lgan hisoblar.
// Tasodifiy son ishlatilmaydi — natija deterministik (testlar uchun muhim).
// =============================================================
import { addDays, todayISO } from '../domain/dates.js';
import { calcTotals } from '../domain/invoice.js';
import { money } from '../domain/money.js';

const CLIENTS = [
  { name: 'Korzinka MChJ', inn: '301234567', phone: '+998 71 200 11 22', email: 'buh@korzinka.uz', address: 'Toshkent sh., Chilonzor t.' },
  { name: 'Artel Electronics', inn: '302223344', phone: '+998 71 205 00 00', email: 'finance@artel.uz', address: 'Toshkent sh., Sergeli t.' },
  { name: 'Uzum Market', inn: '303334455', phone: '+998 78 150 00 00', email: 'ap@uzum.uz', address: 'Toshkent sh., Mirobod t.' },
  { name: 'Najot Ta\'lim', inn: '304445566', phone: '+998 90 123 45 67', email: 'info@najot.uz', address: 'Toshkent sh., Shayxontohur t.' },
  { name: 'Grand Mebel MChJ', inn: '305556677', phone: '+998 93 555 66 77', email: '', address: 'Samarqand sh.' },
  { name: 'Med Line Klinika', inn: '306667788', phone: '+998 95 777 88 99', email: 'admin@medline.uz', address: 'Farg\'ona sh.' },
];

const SERVICES = [
  { name: 'CRM litsenziya (10 foydalanuvchi)', unit: 'oy', price: 1_200_000, vatRate: 12 },
  { name: "Joriy qilish va o'qitish", unit: 'soat', price: 250_000, vatRate: 12 },
  { name: 'Telegram bot integratsiyasi', unit: 'xizmat', price: 7_500_000, vatRate: 12 },
  { name: "Texnik qo'llab-quvvatlash", unit: 'oy', price: 3_000_000, vatRate: 12 },
  { name: 'IP-telefoniya ulash', unit: 'xizmat', price: 2_400_000, vatRate: 12 },
  { name: 'Server ijarasi', unit: 'oy', price: 900_000, vatRate: 0 },
];

/**
 * Har bir demo hisob: [mijoz, necha kun oldin, muddat (kun), qatorlar, to'lov sxemasi, chegirma]
 * to'lov: 'full' — to'liq (N kundan keyin), 'part' — yarmi, null — to'lanmagan
 */
const PLAN = [
  [0, 170, 14, [[0, 10], [1, 12]], ['full', 9], 0],
  [1, 160, 10, [[2, 1]], ['full', 12], 10],
  [2, 150, 15, [[3, 2]], ['full', 20], 0],
  [3, 135, 14, [[0, 5], [5, 3]], ['full', 7], 0],
  [4, 120, 30, [[4, 1], [1, 8]], ['full', 35], 5],
  [0, 105, 14, [[3, 3]], ['full', 10], 0],
  [5, 95, 14, [[0, 8], [1, 16]], ['part', 20], 0],
  [1, 80, 10, [[0, 20]], ['full', 15], 0],
  [2, 70, 15, [[2, 1], [4, 1]], null, 0],
  [3, 55, 14, [[3, 1]], ['full', 5], 0],
  [0, 45, 14, [[5, 6], [3, 1]], ['full', 12], 0],
  [4, 38, 14, [[1, 20]], ['part', 10], 0],
  [5, 30, 14, [[3, 2]], null, 0],
  [1, 20, 10, [[0, 15], [4, 2]], ['full', 6], 10],
  [2, 12, 15, [[3, 1], [5, 2]], ['part', 4], 0],
  [3, 8, 14, [[1, 10]], null, 0],
  [0, 3, 14, [[0, 10]], null, 0],
];

export function buildDemo(today = todayISO()) {
  const clients = CLIENTS.map((c, i) => ({ id: i + 1, ...c }));
  // Raqamlash har yil alohida boshlanadi: INV-2026-001, INV-2027-001 ...
  const seqByYear = {};
  const numberFor = (date) => {
    const y = date.slice(0, 4);
    seqByYear[y] = (seqByYear[y] ?? 0) + 1;
    return `INV-${y}-${String(seqByYear[y]).padStart(3, '0')}`;
  };

  const invoices = PLAN.map(([ci, ago, term, lines, pay, discount], idx) => {
    const date = addDays(today, -ago);
    const c = clients[ci];
    const number = numberFor(date);
    const inv = {
      id: idx + 1,
      number,
      clientId: c.id,
      client: { name: c.name, inn: c.inn, address: c.address },
      date,
      due: addDays(date, term),
      status: 'sent',
      discount,
      note: '',
      items: lines.map(([s, qty]) => ({ ...SERVICES[s], qty })),
      payments: [],
      history: [{ at: date, text: 'Yaratildi va mijozga yuborildi' }],
    };
    if (pay) {
      const [kind, after] = pay;
      const total = calcTotals(inv).total;
      const amount = kind === 'full' ? total : Math.round(total / 2 / 1000) * 1000;
      const payDate = addDays(date, after);
      if (payDate <= today) {
        inv.payments.push({ id: 1, date: payDate, amount, method: idx % 3 === 0 ? 'click' : 'bank' });
        inv.history.push({ at: payDate, text: `To'lov qabul qilindi: ${money(amount)}` });
      }
    }
    return inv;
  });

  // Bitta qoralama — "draft" holatini ko'rsatish uchun
  invoices.push({
    id: invoices.length + 1,
    number: numberFor(today),
    clientId: 4, client: { name: clients[3].name, inn: clients[3].inn, address: clients[3].address },
    date: today, due: addDays(today, 14), status: 'draft', discount: 0, note: 'Shartnoma imzolangach yuboriladi',
    items: [{ ...SERVICES[2], qty: 1 }], payments: [], history: [{ at: today, text: 'Qoralama yaratildi' }],
  });

  return { invoices, clients };
}
