// =============================================================
// Saqlash qatlami (repository).
//
// Store'lar to'g'ridan-to'g'ri localStorage'ga murojaat qilmaydi —
// faqat shu modul orqali. Ertaga backend paydo bo'lsa, faqat shu
// faylni REST/GraphQL chaqiruvlariga almashtirish kifoya.
//
// Ma'lumotlar SXEMA VERSIYASI bilan saqlanadi. Eski formatdagi
// ma'lumot topilsa, migratsiya qilinadi — foydalanuvchi hech narsani
// yo'qotmaydi (v1 → v2: mijozlar bazasi, qisman to'lovlar, qator QQS).
// =============================================================
import { calcTotals } from '../domain/invoice.js';
import { buildDemo } from './demo.js';

export const SCHEMA_VERSION = 2;
export const STORAGE_KEY = 'crm-invoices:v2';
const LEGACY_KEY = 'crm-invoices'; // v1.0 kaliti

export const DEFAULT_SETTINGS = {
  seller: {
    name: 'SmartCRM MChJ',
    inn: '300000001',
    address: "Toshkent sh., Yunusobod t., Amir Temur ko'chasi, 108",
    bank: '"Kapitalbank" ATB',
    account: '20208000900100001001',
    mfo: '00974',
    director: 'A. Tojiboyev',
  },
  prefix: 'INV',
  defaultVat: 12,
  termDays: 14,
};

/** v1 formatini (client: string, withVat, status: paid) v2 ga o'tkazish */
export function migrateV1(list) {
  const clients = [];
  const clientId = (name, inn) => {
    let c = clients.find((x) => (inn && x.inn === inn) || x.name === name);
    if (!c) {
      c = { id: clients.length + 1, name, inn: inn ?? '', phone: '', email: '', address: '' };
      clients.push(c);
    }
    return c.id;
  };

  const invoices = list.map((old) => {
    const items = old.items.map((it) => ({
      name: it.name, unit: 'xizmat', qty: it.qty, price: it.price, vatRate: old.withVat ? 12 : 0,
    }));
    const inv = {
      id: old.id,
      number: old.number,
      clientId: clientId(old.client, old.inn),
      client: { name: old.client, inn: old.inn ?? '', address: '' },
      date: old.date,
      due: old.due,
      status: old.status === 'paid' ? 'sent' : old.status,
      discount: old.discount ?? 0,
      note: '',
      items,
      payments: [],
      history: [{ at: old.date, text: 'v1 dan ko\'chirildi' }],
    };
    // v1'da "paid" — faqat belgi edi. v2'da bu to'liq summadagi to'lov yozuvi.
    if (old.status === 'paid') {
      // Jami yangi qoidalar bilan (qator bo'yicha yaxlitlash) qayta hisoblanadi
      inv.payments.push({ id: 1, date: old.due, amount: calcTotals(inv).total, method: 'bank' });
    }
    return inv;
  });
  return { version: SCHEMA_VERSION, invoices, clients, settings: structuredClone(DEFAULT_SETTINGS) };
}
/**
 * Tashqaridan kelgan (import qilingan / localStorage'dagi) ma'lumotni tekshirish.
 * Buzilgan JSON ilovani "oq ekran"ga tushirmasligi kerak.
 */
export function parseState(raw) {
  const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (Array.isArray(data)) return migrateV1(data); // v1 — oddiy massiv edi
  if (!data || typeof data !== 'object') throw new Error('Noto\'g\'ri format');
  if (data.version > SCHEMA_VERSION) throw new Error(`Yangiroq versiya (v${data.version}) — ilovani yangilang`);
  if (!Array.isArray(data.invoices) || !Array.isArray(data.clients)) throw new Error('invoices/clients topilmadi');
  for (const inv of data.invoices) {
    if (typeof inv.id !== 'number' || typeof inv.number !== 'string' || !Array.isArray(inv.items)) {
      throw new Error(`Buzilgan hisob-faktura: ${JSON.stringify(inv).slice(0, 60)}`);
    }
    inv.payments ??= [];
    inv.history ??= [];
  }
  return {
    version: SCHEMA_VERSION,
    invoices: data.invoices,
    clients: data.clients,
    settings: { ...structuredClone(DEFAULT_SETTINGS), ...data.settings, seller: { ...DEFAULT_SETTINGS.seller, ...data.settings?.seller } },
  };
}

/** Holatni yuklash: v2 → v1 (migratsiya) → demo ma'lumot */
export function load(storage = globalThis.localStorage, today) {
  try {
    const v2 = storage.getItem(STORAGE_KEY);
    if (v2) return parseState(v2);
    const v1 = storage.getItem(LEGACY_KEY);
    if (v1) {
      const migrated = parseState(v1);
      save(migrated, storage);
      return migrated;
    }
  } catch (err) {
    // Buzilgan ma'lumotni yo'qotmaslik uchun zaxira nusxasini saqlab qo'yamiz
    console.error('Ma\'lumotni o\'qib bo\'lmadi, demo yuklanadi:', err);
    const broken = storage.getItem(STORAGE_KEY);
    if (broken) storage.setItem(`${STORAGE_KEY}:broken`, broken);
  }
  return { version: SCHEMA_VERSION, ...buildDemo(today), settings: structuredClone(DEFAULT_SETTINGS) };
}

export function save(state, storage = globalThis.localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify({ ...state, version: SCHEMA_VERSION }));
}
