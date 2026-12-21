// Pinia store va saqlash qatlami (repository) testlari
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { nextTick } from 'vue';
import { useBilling, ValidationError } from '../../src/stores/billing.js';
import * as repo from '../../src/storage/repository.js';
import { buildDemo } from '../../src/storage/demo.js';
import { calcTotals, deriveStatus } from '../../src/domain/invoice.js';

const TODAY = '2026-12-22';

/** Xotiradagi localStorage o'rnini bosuvchi */
function memoryStorage(init = {}) {
  const data = { ...init };
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = String(v)), data };
}

const draft = (over = {}) => ({
  number: 'INV-2026-100', client: { name: 'Yangi Mijoz MChJ', inn: '309998877', address: '' },
  date: TODAY, due: '2027-01-05', status: 'sent', discount: 0, note: '',
  items: [{ name: 'Konsalting', unit: 'soat', qty: 10, price: 100_000, vatRate: 12 }],
  ...over,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 10, 0));
  localStorage.clear();
  setActivePinia(createPinia());
});

describe('demo ma\'lumotlar', () => {
  it('bugunga nisbatan, deterministik va barcha statuslarni qamraydi', () => {
    const a = buildDemo(TODAY);
    expect(buildDemo(TODAY)).toEqual(a);
    const statuses = new Set(a.invoices.map((i) => deriveStatus(i, TODAY)));
    for (const s of ['draft', 'sent', 'partial', 'paid', 'overdue']) expect(statuses).toContain(s);
    // raqamlar yil ichida takrorlanmaydi
    const nums = a.invoices.map((i) => i.number);
    expect(new Set(nums).size).toBe(nums.length);
    // to'lov hech qachon jamidan oshmaydi va kelajakda emas
    for (const inv of a.invoices) {
      const paid = inv.payments.reduce((s, p) => s + p.amount, 0);
      expect(paid).toBeLessThanOrEqual(calcTotals(inv).total);
      inv.payments.forEach((p) => expect(p.date <= TODAY).toBe(true));
    }
  });
});

describe('repository', () => {
  it('v1 ma\'lumotlarini v2 ga migratsiya qiladi', () => {
    const v1 = [
      { id: 1, number: 'INV-2026-001', client: 'Korzinka MChJ', inn: '301234567', date: '2026-12-01', due: '2026-12-15', status: 'paid', discount: 0, withVat: true, items: [{ name: 'Litsenziya', qty: 1, price: 12_000_000 }] },
      { id: 2, number: 'INV-2026-002', client: 'Korzinka MChJ', inn: '301234567', date: '2026-12-10', due: '2026-12-20', status: 'sent', discount: 10, withVat: false, items: [{ name: 'Bot', qty: 1, price: 7_500_000 }] },
    ];
    const storage = memoryStorage({ 'crm-invoices': JSON.stringify(v1) });
    const state = repo.load(storage, TODAY);
    expect(state.clients).toHaveLength(1); // bitta STIR — bitta mijoz
    expect(state.invoices[0].items[0].vatRate).toBe(12);
    expect(state.invoices[1].items[0].vatRate).toBe(0);
    expect(state.invoices[0].payments[0]).toMatchObject({ amount: 13_440_000, date: '2026-12-15' });
    expect(deriveStatus(state.invoices[0], TODAY)).toBe('paid');
    expect(JSON.parse(storage.data[repo.STORAGE_KEY]).version).toBe(2); // natija saqlandi
  });

  it('buzilgan ma\'lumotda demo yuklaydi va eski nusxani saqlab qo\'yadi', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const storage = memoryStorage({ [repo.STORAGE_KEY]: '{buzilgan' });
    const state = repo.load(storage, TODAY);
    expect(state.invoices.length).toBeGreaterThan(5);
    expect(storage.data[`${repo.STORAGE_KEY}:broken`]).toBe('{buzilgan');
    expect(err).toHaveBeenCalled();
  });

  it('parseState: noto\'g\'ri tuzilmani rad etadi, yetishmagan maydonlarni to\'ldiradi', () => {
    expect(() => repo.parseState('null')).toThrow();
    expect(() => repo.parseState({ version: 9, invoices: [], clients: [] })).toThrow(/Yangiroq/);
    expect(() => repo.parseState({ invoices: {}, clients: [] })).toThrow(/topilmadi/);
    expect(() => repo.parseState({ invoices: [{ id: 'x' }], clients: [] })).toThrow(/Buzilgan/);
    const s = repo.parseState({ invoices: [{ id: 1, number: 'A', items: [] }], clients: [], settings: { seller: { name: 'X' } } });
    expect(s.invoices[0].payments).toEqual([]);
    expect(s.settings.seller).toMatchObject({ name: 'X', mfo: repo.DEFAULT_SETTINGS.seller.mfo });
    expect(s.settings.prefix).toBe('INV');
  });
});

describe('billing store', () => {
  it('yangi hisob yaratadi, mijozni avtomatik qo\'shadi va saqlaydi', async () => {
    const store = useBilling();
    const before = store.clients.length;
    const id = store.saveInvoice(draft());
    const inv = store.enrichedById(id);
    expect(inv).toMatchObject({ total: 1_120_000, status: 'sent', balance: 1_120_000 });
    expect(store.clients).toHaveLength(before + 1);
    expect(inv.history[0].text).toMatch(/yuborildi/);
    await nextTick();
    expect(JSON.parse(localStorage.getItem(repo.STORAGE_KEY)).invoices.some((i) => i.id === id)).toBe(true);
  });

  it('mavjud mijozni STIR bo\'yicha topadi (dublikat yaratmaydi)', () => {
    const store = useBilling();
    const before = store.clients.length;
    store.saveInvoice(draft({ client: { name: 'korzinka', inn: '301234567' } }));
    expect(store.clients).toHaveLength(before);
  });

  it('validatsiya xatolari ValidationError sifatida qaytadi', () => {
    const store = useBilling();
    const existing = store.invoices[0].number;
    try {
      store.saveInvoice(draft({ number: ` ${existing} `, client: { name: '' } }));
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ValidationError);
      expect(e.errors).toHaveProperty('number');
      expect(e.errors).toHaveProperty('client');
    }
  });

  it('qisman to\'lov → to\'liq to\'lov → to\'lovni bekor qilish', () => {
    const store = useBilling();
    const id = store.saveInvoice(draft());
    store.addPayment(id, { amount: 500_000, method: 'payme' });
    expect(store.enrichedById(id)).toMatchObject({ status: 'partial', balance: 620_000 });
    expect(() => store.addPayment(id, { amount: 620_001 })).toThrow(/ortiq/);
    store.addPayment(id, { amount: 620_000, method: 'cash' });
    expect(store.enrichedById(id).status).toBe('paid');
    const pid = store.byId(id).payments[1].id;
    store.removePayment(id, pid);
    expect(store.enrichedById(id).status).toBe('partial');
    expect(store.byId(id).history.at(-1).text).toMatch(/bekor/);
    store.removePayment(id, 999); // mavjud bo'lmagan to'lov — jim o'tadi
  });

  it('tahrirlashda jami to\'langan summadan kam bo\'lolmaydi', () => {
    const store = useBilling();
    const id = store.saveInvoice(draft());
    store.addPayment(id, { amount: 1_000_000 });
    const edited = { ...store.byId(id), items: [{ name: 'Arzon', unit: 'soat', qty: 1, price: 1000, vatRate: 0 }] };
    expect(() => store.saveInvoice(edited)).toThrow(ValidationError);
    store.saveInvoice({ ...store.byId(id), note: 'yangilandi' });
    expect(store.byId(id)).toMatchObject({ note: 'yangilandi' });
    expect(store.byId(id).payments).toHaveLength(1); // to'lovlar saqlanib qoladi
  });

  it('qoralama: yuborish, o\'chirish; yuborilganini o\'chirib bo\'lmaydi', () => {
    const store = useBilling();
    const id = store.saveInvoice(draft({ status: 'draft' }));
    expect(() => store.addPayment(id, { amount: 1 })).toThrow(/yuboring/);
    store.send(id);
    store.send(id); // ikkinchi marta — hech narsa qilmaydi
    expect(store.byId(id).history.filter((h) => /yuborildi/.test(h.text))).toHaveLength(1);
    expect(() => store.remove(id)).toThrow(/qoralama/);
    const d2 = store.saveInvoice(draft({ number: 'INV-2026-101', status: 'draft' }));
    store.remove(d2);
    expect(store.byId(d2)).toBeUndefined();
  });

  it('bekor qilish: to\'lovli hisobni bekor qilib bo\'lmaydi', () => {
    const store = useBilling();
    const id = store.saveInvoice(draft());
    store.cancel(id);
    expect(store.enrichedById(id)).toMatchObject({ status: 'cancelled', balance: 0 });
    const id2 = store.saveInvoice(draft({ number: 'INV-2026-102' }));
    store.addPayment(id2, { amount: 1000 });
    expect(() => store.cancel(id2)).toThrow(/qaytaring/);
  });

  it('nusxa yangi raqam bilan qoralama yaratadi', () => {
    const store = useBilling();
    const src = store.invoices.find((i) => i.payments.length);
    const id = store.duplicate(src.id);
    const copy = store.byId(id);
    expect(copy).toMatchObject({ status: 'draft', date: TODAY, payments: [] });
    expect(copy.number).not.toBe(src.number);
    expect(copy.items).toEqual(src.items);
  });

  it('suggestNumber prefiks sozlamasini hisobga oladi', () => {
    const store = useBilling();
    store.updateSettings({ ...store.settings, prefix: 'SF' });
    expect(store.suggestNumber()).toBe('SF-2026-001');
  });

  it('mijozlar: validatsiya, STIR dublikati, hisobli mijozni o\'chirish taqiqi', () => {
    const store = useBilling();
    expect(() => store.saveClient({ name: '' })).toThrow(ValidationError);
    expect(() => store.saveClient({ name: 'A', inn: '123' })).toThrow(ValidationError);
    expect(() => store.saveClient({ name: 'A', inn: '301234567' })).toThrow(/tegishli/);
    store.saveClient({ name: 'Bo\'sh Mijoz', inn: '' });
    const c = store.clients.at(-1);
    store.saveClient({ ...c, phone: '+998 90 000 00 00' });
    expect(store.clients.at(-1).phone).toBe('+998 90 000 00 00');
    expect(() => store.removeClient(1)).toThrow(/hisob-fakturalar bor/);
    store.removeClient(c.id);
    expect(store.clients.find((x) => x.id === c.id)).toBeUndefined();
  });

  it('clientStats va dashboard getterlari', () => {
    const store = useBilling();
    const korzinka = store.clientStats.find((c) => c.inn === '301234567');
    expect(korzinka.invoiceCount).toBeGreaterThan(1);
    expect(korzinka.billed).toBe(korzinka.paid + korzinka.balance);
    expect(store.revenue).toHaveLength(6);
    expect(store.kpi.outstanding).toBe(Object.values(store.aging).reduce((a, b) => a + b, 0));
    expect(store.statusCounts.all).toBe(store.invoices.length);
  });

  it('zaxira: eksport → import aylanmasi; noto\'g\'ri fayl ma\'lumotga tegmaydi', () => {
    const store = useBilling();
    const backup = store.exportBackup();
    store.saveInvoice(draft());
    const count = store.invoices.length;
    expect(() => store.importBackup('{"invoices": 5}')).toThrow();
    expect(store.invoices).toHaveLength(count);
    store.importBackup(backup);
    expect(store.invoices).toHaveLength(count - 1);
    store.resetDemo();
    expect(store.invoices).toHaveLength(buildDemo(TODAY).invoices.length);
  });

  it('tick() yangi kunni oladi va statuslar qayta hisoblanadi', () => {
    const store = useBilling();
    const id = store.saveInvoice(draft({ due: TODAY }));
    expect(store.enrichedById(id).status).toBe('sent');
    vi.setSystemTime(new Date(2026, 11, 23, 0, 30)); // yarim tundan keyin (UTC bo'yicha hali 22-dekabr)
    store.tick();
    expect(store.today).toBe('2026-12-23');
    expect(store.enrichedById(id).status).toBe('overdue');
  });
});
