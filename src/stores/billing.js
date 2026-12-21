// =============================================================
// Pinia store (setup sintaksisi) — ilovaning yagona holat manbai.
//
//  state    : invoices, clients, settings (repository orqali saqlanadi)
//  getters  : enriched (hisoblangan status/qoldiq), clientStats, kpi...
//  actions  : saveInvoice, addPayment, send, cancel, duplicate, import...
//
// Biznes qoidalar domain/ papkasida — store faqat ularni chaqiradi va
// natijani holatga yozadi. Har bir muhim amal hisob tarixiga (audit) tushadi.
// =============================================================
import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import { todayISO } from '../domain/dates.js';
import { money } from '../domain/money.js';
import {
  calcTotals, clone, duplicateInvoice, enrich, nextNumber, validateInvoice, validatePayment,
} from '../domain/invoice.js';
import { agingReport, kpis, monthlyRevenue, topDebtors } from '../domain/reports.js';
import * as repo from '../storage/repository.js';
import { buildDemo } from '../storage/demo.js';

/** Validatsiya xatosi: forma uni maydonlar bo'yicha ko'rsatadi */
export class ValidationError extends Error {
  constructor(errors) {
    super(Object.values(errors)[0]);
    this.errors = errors;
  }
}

export const useBilling = defineStore('billing', () => {
  // ---------------- holat ----------------
  const today = ref(todayISO());
  const initial = repo.load(globalThis.localStorage, today.value);
  const invoices = ref(initial.invoices);
  const clients = ref(initial.clients);
  const settings = ref(initial.settings);

  // Har qanday o'zgarish avtomatik saqlanadi (repository orqali)
  watch([invoices, clients, settings], () => persist(), { deep: true });
  function persist() {
    repo.save({ invoices: invoices.value, clients: clients.value, settings: settings.value });
  }

  // Yarim tundan keyin ochiq qolgan tab ham "muddati o'tgan"ni to'g'ri ko'rsatsin
  function tick() {
    today.value = todayISO();
  }

  // ---------------- getterlar ----------------
  /** Barcha hisob-fakturalar + jami, to'langan, qoldiq, hisoblangan status */
  const enriched = computed(() =>
    invoices.value.map((inv) => enrich(inv, today.value)).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id),
  );
  const byId = (id) => invoices.value.find((x) => x.id === Number(id));
  const enrichedById = (id) => enriched.value.find((x) => x.id === Number(id));

  const kpi = computed(() => kpis(enriched.value, today.value));
  const aging = computed(() => agingReport(enriched.value));
  const revenue = computed(() => monthlyRevenue(enriched.value, today.value, 6));
  const debtors = computed(() => topDebtors(enriched.value, 5));

  const statusCounts = computed(() =>
    enriched.value.reduce((acc, i) => ((acc[i.status] = (acc[i.status] ?? 0) + 1), acc), { all: enriched.value.length }),
  );

  /** Mijozlar ro'yxati + har biri bo'yicha jami hisob, to'langan va qarz */
  const clientStats = computed(() =>
    clients.value.map((c) => {
      const own = enriched.value.filter((i) => i.clientId === c.id && i.status !== 'cancelled' && i.status !== 'draft');
      return {
        ...c,
        invoiceCount: own.length,
        billed: own.reduce((s, i) => s + i.total, 0),
        paid: own.reduce((s, i) => s + i.paid, 0),
        balance: own.reduce((s, i) => s + i.balance, 0),
        overdue: own.filter((i) => i.status === 'overdue').reduce((s, i) => s + i.balance, 0),
        lastInvoice: own[0]?.date ?? null,
      };
    }),
  );

  const suggestNumber = () => nextNumber(invoices.value, { prefix: settings.value.prefix, year: Number(today.value.slice(0, 4)) });

  // ---------------- yordamchilar ----------------
  const newId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;
  const log = (inv, text) => inv.history.push({ at: today.value, text });

  /** Mijozni STIR (bo'lsa) yoki nom bo'yicha topadi, topilmasa — yaratadi */
  function upsertClient({ name, inn, address }) {
    const n = name.trim();
    let c = clients.value.find((x) => (inn && x.inn === inn) || x.name.toLowerCase() === n.toLowerCase());
    if (!c) {
      c = { id: newId(clients.value), name: n, inn: inn ?? '', phone: '', email: '', address: address ?? '' };
      clients.value.push(c);
    } else {
      if (inn && !c.inn) c.inn = inn;
      if (address && !c.address) c.address = address;
    }
    return c;
  }

  // ---------------- amallar ----------------
  /**
   * Yaratish yoki tahrirlash. Validatsiyadan o'tmasa ValidationError.
   * @returns {number} hisob-faktura id
   */
  function saveInvoice(draft) {
    const data = clone(draft);
    data.number = data.number.trim();
    const existingNumbers = invoices.value.filter((i) => i.id !== data.id).map((i) => i.number);
    const errors = validateInvoice(data, { existingNumbers });
    if (Object.keys(errors).length) throw new ValidationError(errors);

    if (data.id) {
      const cur = byId(data.id);
      // To'lov olingan hisob summasini to'lovdan pastga tushirib bo'lmaydi
      const paid = cur.payments.reduce((s, p) => s + p.amount, 0);
      if (calcTotals(data).total < paid) throw new ValidationError({ items: "Jami summa to'langan summadan kam bo'lishi mumkin emas" });
    }

    const client = upsertClient(data.client);
    data.clientId = client.id;
    data.client = { name: client.name, inn: client.inn, address: client.address };

    if (data.id) {
      const cur = byId(data.id);
      Object.assign(cur, { ...data, payments: cur.payments, history: cur.history });
      log(cur, 'Tahrirlandi');
      return cur.id;
    }
    const inv = { ...data, id: newId(invoices.value), payments: [], history: [] };
    log(inv, inv.status === 'draft' ? 'Qoralama yaratildi' : 'Yaratildi va yuborildi');
    invoices.value.push(inv);
    return inv.id;
  }

  function send(id) {
    const inv = byId(id);
    if (inv.status !== 'draft') return;
    inv.status = 'sent';
    log(inv, 'Mijozga yuborildi');
  }

  function cancel(id) {
    const inv = byId(id);
    if (inv.payments.length) throw new Error("To'lov olingan hisobni bekor qilib bo'lmaydi — avval to'lovni qaytaring");
    inv.status = 'cancelled';
    log(inv, 'Bekor qilindi');
  }

  function addPayment(id, { amount, date = today.value, method = 'bank' }) {
    const inv = byId(id);
    const payment = { amount: Number(amount), date, method };
    const err = validatePayment(inv, payment, today.value);
    if (err) throw new Error(err);
    inv.payments.push({ id: newId(inv.payments), ...payment });
    log(inv, `To'lov qabul qilindi: ${money(payment.amount)}`);
  }

  function removePayment(id, paymentId) {
    const inv = byId(id);
    const p = inv.payments.find((x) => x.id === paymentId);
    if (!p) return;
    inv.payments = inv.payments.filter((x) => x.id !== paymentId);
    log(inv, `To'lov bekor qilindi: ${money(p.amount)}`);
  }

  function duplicate(id) {
    const copy = duplicateInvoice(byId(id), { number: suggestNumber(), today: today.value, termDays: settings.value.termDays });
    copy.id = newId(invoices.value);
    log(copy, `${byId(id).number} nusxasi sifatida yaratildi`);
    invoices.value.push(copy);
    return copy.id;
  }

  /** Faqat qoralamani o'chirish mumkin — yuborilgan hisob hujjat, u bekor qilinadi */
  function remove(id) {
    if (byId(id).status !== 'draft') throw new Error("Faqat qoralamani o'chirish mumkin. Yuborilgan hisobni bekor qiling.");
    invoices.value = invoices.value.filter((x) => x.id !== Number(id));
  }

  function saveClient(data) {
    if (!data.name?.trim()) throw new ValidationError({ name: 'Nom kiritilmagan' });
    if (data.inn && !/^\d{9}$/.test(data.inn)) throw new ValidationError({ inn: 'STIR 9 ta raqam' });
    const dup = clients.value.find((c) => c.id !== data.id && data.inn && c.inn === data.inn);
    if (dup) throw new ValidationError({ inn: `Bu STIR ${dup.name} ga tegishli` });
    if (data.id) Object.assign(clients.value.find((c) => c.id === data.id), data);
    else clients.value.push({ ...data, id: newId(clients.value) });
  }

  function removeClient(id) {
    if (invoices.value.some((i) => i.clientId === id)) throw new Error("Bu mijozda hisob-fakturalar bor — o'chirib bo'lmaydi");
    clients.value = clients.value.filter((c) => c.id !== id);
  }

  function updateSettings(next) {
    settings.value = clone(next);
  }

  // ---------------- zaxira nusxa ----------------
  const exportBackup = () =>
    JSON.stringify({ version: repo.SCHEMA_VERSION, exportedAt: new Date().toISOString(), invoices: invoices.value, clients: clients.value, settings: settings.value }, null, 2);

  /** JSON fayldan tiklash. Noto'g'ri fayl joriy ma'lumotga tegmaydi. */
  function importBackup(text) {
    const state = repo.parseState(text);
    invoices.value = state.invoices;
    clients.value = state.clients;
    settings.value = state.settings;
  }

  function resetDemo() {
    const demo = buildDemo(today.value);
    invoices.value = demo.invoices;
    clients.value = demo.clients;
    settings.value = structuredClone(repo.DEFAULT_SETTINGS);
  }

  return {
    today, invoices, clients, settings,
    enriched, kpi, aging, revenue, debtors, statusCounts, clientStats,
    byId, enrichedById, suggestNumber, tick, persist,
    saveInvoice, send, cancel, addPayment, removePayment, duplicate, remove,
    saveClient, removeClient, updateSettings, exportBackup, importBackup, resetDemo,
  };
});
