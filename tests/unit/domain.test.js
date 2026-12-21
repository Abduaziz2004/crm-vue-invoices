// Domain qatlami testlari: pul, sana, hisob-faktura qoidalari, hisobotlar, CSV
import { describe, expect, it } from 'vitest';
import { amountInWords, compactMoney, formatNumber, money, roundSom } from '../../src/domain/money.js';
import { addDays, daysBetween, formatDate, isValidISODate, toISODate } from '../../src/domain/dates.js';
import {
  calcLine, calcTotals, deriveStatus, duplicateInvoice, enrich, isValidInn, nextNumber, validateInvoice, validatePayment,
} from '../../src/domain/invoice.js';
import { agingReport, averageDaysToPay, kpis, monthlyRevenue, topDebtors } from '../../src/domain/reports.js';
import { csvCell, invoicesToCsv } from '../../src/domain/csv.js';

const TODAY = '2026-12-22';
const make = (over = {}) => ({
  id: 1, number: 'INV-2026-001', clientId: 1, client: { name: 'Korzinka', inn: '301234567' },
  date: '2026-12-01', due: '2026-12-15', status: 'sent', discount: 0,
  items: [{ name: 'Xizmat', unit: 'xizmat', qty: 1, price: 1_000_000, vatRate: 12 }],
  payments: [], history: [], ...over,
});

describe('money', () => {
  it('summani so\'z bilan yozadi', () => {
    expect(amountInWords(0)).toBe('nol');
    expect(amountInWords(1_250_000)).toBe('bir million ikki yuz ellik ming');
    expect(amountInWords(15_232_000)).toBe("o'n besh million ikki yuz o'ttiz ikki ming");
    expect(amountInWords(1_000_001)).toBe('bir million bir');
    expect(amountInWords(2_000_000_000)).toBe('ikki milliard');
    expect(amountInWords(919)).toBe("to'qqiz yuz o'n to'qqiz");
    expect(amountInWords(-40)).toBe('minus qirq');
  });
  it('juda katta yoki son bo\'lmagan qiymatda xato beradi', () => {
    expect(() => amountInWords(1e15)).toThrow(RangeError);
    expect(() => amountInWords(NaN)).toThrow(RangeError);
  });
  it('formatlash oddiy probel bilan (Intl\'ning U+202F belgisisiz)', () => {
    expect(formatNumber(1234567)).toBe('1 234 567');
    expect(money(999)).toBe("999 so'm");
    expect(formatNumber(-1500)).toBe('−1 500');
    expect(compactMoney(12_500_000)).toBe('12,5 mln');
    expect(compactMoney(2_000_000_000)).toBe('2 mlrd');
    expect(compactMoney(45_000)).toBe('45 ming');
    expect(compactMoney(12)).toBe('12');
    expect(roundSom(-2.5)).toBe(-3);
  });
});

describe('dates', () => {
  it('oy va yil chegarasidan o\'tadi', () => {
    expect(addDays('2026-12-25', 14)).toBe('2027-01-08');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29'); // kabisa yili
    expect(daysBetween('2026-12-01', '2026-12-22')).toBe(21);
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
  });
  it('sanani tekshiradi va formatlaydi', () => {
    expect(isValidISODate('2026-02-30')).toBe(false);
    expect(isValidISODate('2026-2-3')).toBe(false);
    expect(isValidISODate('2026-12-22')).toBe(true);
    expect(formatDate('2026-12-05')).toBe('5-dek 2026');
    expect(formatDate(null)).toBe('—');
    expect(toISODate(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
});

describe('summalar', () => {
  it('chegirma → QQS tartibida, har bosqich butun so\'mga yaxlitlanadi', () => {
    expect(calcLine({ qty: 3, price: 333_333, vatRate: 12 }, 10)).toEqual({
      gross: 999_999, discount: 100_000, net: 899_999, vat: 108_000, total: 1_007_999,
    });
  });
  it('jami = qatorlar yig\'indisi (float xatosi yo\'q)', () => {
    const inv = make({ items: [
      { qty: 1, price: 0.1, vatRate: 0 }, { qty: 1, price: 0.2, vatRate: 0 },
      { qty: 2, price: 1_250_000, vatRate: 12 }, { qty: 1, price: 900_000, vatRate: 0 },
    ] });
    const t = calcTotals(inv);
    expect(t.subtotal).toBe(3_400_000);
    expect(t.vat).toBe(300_000);
    expect(t.vatByRate).toEqual({ 12: 300_000 });
    expect(t.total).toBe(3_700_000);
    expect(Number.isInteger(t.total)).toBe(true);
  });
});

describe('status', () => {
  it('to\'lov va sanadan kelib chiqib hisoblanadi', () => {
    expect(deriveStatus(make({ due: '2027-01-01' }), TODAY)).toBe('sent');
    expect(deriveStatus(make(), TODAY)).toBe('overdue');
    expect(deriveStatus(make({ due: '2027-01-01', payments: [{ amount: 500_000 }] }), TODAY)).toBe('partial');
    expect(deriveStatus(make({ payments: [{ amount: 1_120_000 }] }), TODAY)).toBe('paid');
    expect(deriveStatus(make({ status: 'draft', due: '2020-01-01' }), TODAY)).toBe('draft');
    expect(deriveStatus(make({ status: 'cancelled' }), TODAY)).toBe('cancelled');
  });
  it('muddat kuni o\'zida hali "overdue" emas', () => {
    expect(deriveStatus(make({ due: TODAY }), TODAY)).toBe('sent');
  });
  it('enrich: qoldiq va kechikish kunlari', () => {
    const e = enrich(make({ payments: [{ amount: 120_000 }] }), TODAY);
    expect(e).toMatchObject({ total: 1_120_000, paid: 120_000, balance: 1_000_000, status: 'overdue', daysOverdue: 7 });
    expect(enrich(make({ status: 'cancelled' }), TODAY).balance).toBe(0);
  });
});

describe('raqamlash va tekshiruv', () => {
  it('eng katta raqamdan +1 (o\'chirilgan hisob raqami takrorlanmaydi)', () => {
    const list = [{ number: 'INV-2026-001' }, { number: 'INV-2026-007' }, { number: 'INV-2025-099' }, { number: 'X' }];
    expect(nextNumber(list, { year: 2026 })).toBe('INV-2026-008');
    expect(nextNumber(list, { year: 2027 })).toBe('INV-2027-001');
    expect(nextNumber([{ number: 'A.B-2026-004' }], { prefix: 'A.B', year: 2026 })).toBe('A.B-2026-005');
  });
  it('STIR 9 raqam yoki bo\'sh', () => {
    expect(isValidInn('')).toBe(true);
    expect(isValidInn('301234567')).toBe(true);
    expect(isValidInn('30123456')).toBe(false);
    expect(isValidInn('30123456a')).toBe(false);
  });
  it('validateInvoice maydon bo\'yicha xatolar qaytaradi', () => {
    expect(validateInvoice(make())).toEqual({});
    const e = validateInvoice(make({
      number: 'INV-2026-001', client: { name: ' ', inn: '12' }, due: '2026-11-01', discount: 120,
      items: [{ name: '', qty: 0, price: -1, vatRate: 15 }],
    }), { existingNumbers: ['INV-2026-001'] });
    expect(Object.keys(e).sort()).toEqual(
      ['client', 'discount', 'due', 'inn', 'items.0.name', 'items.0.price', 'items.0.qty', 'items.0.vatRate', 'number'].sort(),
    );
    expect(validateInvoice(make({ items: [], date: 'x' }))).toMatchObject({ items: expect.any(String), date: expect.any(String) });
  });
  it('validatePayment: ortiqcha, kelajakdagi va noto\'g\'ri to\'lovlarni rad etadi', () => {
    const inv = make();
    const ok = { amount: 1_120_000, date: TODAY, method: 'click' };
    expect(validatePayment(inv, ok, TODAY)).toBeNull();
    expect(validatePayment(inv, { ...ok, amount: 1_120_001 }, TODAY)).toMatch(/ortiq/);
    expect(validatePayment(inv, { ...ok, amount: 10.5 }, TODAY)).toMatch(/butun/);
    expect(validatePayment(inv, { ...ok, date: '2027-01-01' }, TODAY)).toMatch(/Kelajak/);
    expect(validatePayment(inv, { ...ok, date: '2026-11-01' }, TODAY)).toMatch(/oldin/);
    expect(validatePayment(inv, { ...ok, method: 'btc' }, TODAY)).toMatch(/usul/);
    expect(validatePayment(inv, { ...ok, date: '2026-13-01' }, TODAY)).toMatch(/Sana/);
    expect(validatePayment(make({ status: 'cancelled' }), ok, TODAY)).toMatch(/Bekor/);
    expect(validatePayment(make({ status: 'draft' }), ok, TODAY)).toMatch(/yuboring/);
  });
  it('nusxa: yangi raqam, qoralama, to\'lovsiz', () => {
    const src = make({ payments: [{ amount: 1 }], history: [{ text: 'x' }] });
    const copy = duplicateInvoice(src, { number: 'INV-2026-050', today: TODAY, termDays: 10 });
    expect(copy).toMatchObject({ number: 'INV-2026-050', date: TODAY, due: '2027-01-01', status: 'draft', payments: [], history: [] });
    expect(copy.id).toBeUndefined();
    copy.items[0].name = 'o\'zgardi';
    expect(src.items[0].name).toBe('Xizmat'); // chuqur nusxa
  });
});

describe('hisobotlar', () => {
  const list = [
    make({ id: 1, due: '2027-01-10' }), // current
    make({ id: 2, due: '2026-12-10' }), // 12 kun
    make({ id: 3, due: '2026-10-01', clientId: 2, client: { name: 'Artel' } }), // 82 kun
    make({ id: 4, due: '2026-08-01', clientId: 2, client: { name: 'Artel' } }), // 143 kun
    make({ id: 5, date: '2026-11-01', due: '2026-11-15', payments: [{ date: '2026-11-11', amount: 1_120_000 }] }),
    make({ id: 6, status: 'cancelled' }),
  ].map((i) => enrich(i, TODAY));

  it('aging: qarz yoshi bo\'yicha guruhlaydi', () => {
    expect(agingReport(list)).toEqual({ current: 1_120_000, d30: 1_120_000, d60: 0, d90: 1_120_000, d90plus: 1_120_000 });
  });
  it('oylik tushum: kassa usuli (to\'lov sanasi bo\'yicha)', () => {
    const rows = monthlyRevenue(list, TODAY, 3);
    expect(rows.map((r) => r.month)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(rows[1]).toEqual({ month: '2026-11', invoiced: 1_120_000, collected: 1_120_000 });
    expect(rows[2].invoiced).toBe(4 * 1_120_000); // bekor qilingan hisobga kirmaydi
  });
  it('yil chegarasi: yanvarda oxirgi oylar o\'tgan yildan olinadi', () => {
    expect(monthlyRevenue([], '2027-01-15', 3).map((r) => r.month)).toEqual(['2026-11', '2026-12', '2027-01']);
  });
  it('eng katta qarzdorlar va DSO', () => {
    const top = topDebtors(list);
    expect(top[0]).toMatchObject({ name: 'Artel', balance: 2_240_000, overdue: 2_240_000, count: 2 });
    expect(averageDaysToPay(list)).toBe(10);
    expect(averageDaysToPay([])).toBeNull();
  });
  it('KPI', () => {
    expect(kpis(list, TODAY)).toMatchObject({
      outstanding: 4 * 1_120_000, overdue: 3 * 1_120_000, overdueCount: 3, collectedThisMonth: 0, dso: 10,
    });
  });
});

describe('CSV', () => {
  it('maxsus belgilar va formula injection', () => {
    expect(csvCell('oddiy')).toBe('oddiy');
    expect(csvCell('a;b')).toBe('"a;b"');
    expect(csvCell('"MChJ"')).toBe('"""MChJ"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(null)).toBe('');
  });
  it('BOM, sarlavha va status matni', () => {
    const csv = invoicesToCsv([enrich(make(), TODAY)]);
    expect(csv.startsWith('\uFEFFRaqam;Sana')).toBe(true);
    expect(csv.split('\r\n')[1]).toBe("INV-2026-001;2026-12-01;2026-12-15;Korzinka;301234567;1000000;120000;1120000;0;1120000;Muddati o'tgan");
  });
});
