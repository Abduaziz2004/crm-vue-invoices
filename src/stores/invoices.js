// =============================================================
// Pinia store — hisob-fakturalar holati va biznes mantiq
// =============================================================
import { defineStore } from 'pinia';

export const VAT_RATE = 0.12; // O'zbekistonda QQS stavkasi — 12%

/** Bitta hisob-faktura summalarini hisoblash (qatorlar, chegirma, QQS) */
export function calcTotals(inv) {
  const subtotal = inv.items.reduce((s, it) => s + it.qty * it.price, 0);
  const discount = subtotal * (inv.discount / 100);
  const taxable = subtotal - discount;
  const vat = inv.withVat ? taxable * VAT_RATE : 0;
  return { subtotal, discount, vat, total: taxable + vat };
}

const KEY = 'crm-invoices';

const demo = [
  {
    id: 1, number: 'INV-2026-001', client: 'Korzinka MChJ', inn: '301234567',
    date: '2026-12-01', due: '2026-12-15', status: 'paid', discount: 0, withVat: true,
    items: [{ name: 'CRM litsenziya (10 foydalanuvchi)', qty: 1, price: 12_000_000 },
            { name: 'Joriy qilish va o\'qitish', qty: 3, price: 2_500_000 }],
  },
  {
    id: 2, number: 'INV-2026-002', client: 'Artel Electronics', inn: '302223344',
    date: '2026-12-10', due: '2026-12-20', status: 'sent', discount: 10, withVat: true,
    items: [{ name: 'Telegram bot integratsiyasi', qty: 1, price: 7_500_000 }],
  },
  {
    id: 3, number: 'INV-2026-003', client: 'Uzum Market', inn: '303334455',
    date: '2026-11-20', due: '2026-12-05', status: 'sent', discount: 0, withVat: false,
    items: [{ name: 'Texnik qo\'llab-quvvatlash (oy)', qty: 2, price: 3_000_000 }],
  },
];

export const useInvoices = defineStore('invoices', {
  state: () => ({
    list: JSON.parse(localStorage.getItem(KEY) || 'null') ?? demo,
    filter: 'all',
  }),

  getters: {
    /** Muddati o'tgan, lekin to'lanmagan hisoblar avtomatik "overdue" bo'ladi */
    withStatus: (s) =>
      s.list.map((inv) => ({
        ...inv,
        status: inv.status === 'sent' && new Date(inv.due) < new Date() ? 'overdue' : inv.status,
        ...calcTotals(inv),
      })),
    filtered() {
      return this.filter === 'all' ? this.withStatus : this.withStatus.filter((i) => i.status === this.filter);
    },
    stats() {
      const sum = (st) => this.withStatus.filter((i) => i.status === st).reduce((s, i) => s + i.total, 0);
      return { paid: sum('paid'), pending: sum('sent'), overdue: sum('overdue') };
    },
    nextNumber: (s) => `INV-${new Date().getFullYear()}-${String(s.list.length + 1).padStart(3, '0')}`,
  },

  actions: {
    save(inv) {
      if (inv.id) {
        const i = this.list.findIndex((x) => x.id === inv.id);
        this.list[i] = inv;
      } else {
        inv.id = Math.max(0, ...this.list.map((x) => x.id)) + 1;
        this.list.push(inv);
      }
      this.persist();
      return inv.id;
    },
    markPaid(id) {
      this.list.find((x) => x.id === id).status = 'paid';
      this.persist();
    },
    remove(id) {
      this.list = this.list.filter((x) => x.id !== id);
      this.persist();
    },
    persist() {
      localStorage.setItem(KEY, JSON.stringify(this.list));
    },
  },
});
