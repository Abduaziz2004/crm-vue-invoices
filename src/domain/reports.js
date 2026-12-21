// =============================================================
// Moliyaviy hisobotlar — dashboard shu funksiyalardan foydalanadi.
// Kirish: enrich() qilingan hisob-fakturalar ro'yxati.
// =============================================================
import { addDays, daysBetween } from './dates.js';

/**
 * Debitorlik qarzining yoshi (aging) — buxgalteriyada standart hisobot:
 * qarzlar muddatidan necha kun o'tganiga qarab guruhlanadi.
 * "current" — muddati hali kelmagan qoldiqlar.
 */
export const AGING_BUCKETS = [
  { key: 'current', label: 'Muddati kelmagan' },
  { key: 'd30', label: '1–30 kun' },
  { key: 'd60', label: '31–60 kun' },
  { key: 'd90', label: '61–90 kun' },
  { key: 'd90plus', label: '90+ kun' },
];

export function agingReport(invoices) {
  const out = Object.fromEntries(AGING_BUCKETS.map((b) => [b.key, 0]));
  for (const inv of invoices) {
    if (inv.balance <= 0) continue;
    const d = inv.daysOverdue;
    const key = d <= 0 ? 'current' : d <= 30 ? 'd30' : d <= 60 ? 'd60' : d <= 90 ? 'd90' : 'd90plus';
    out[key] += inv.balance;
  }
  return out;
}

/**
 * Oxirgi N oy bo'yicha: qancha hisob yozildi va qancha pul tushdi.
 * Tushum to'lov SANASI bo'yicha hisoblanadi (kassa usuli), hisob sanasi bo'yicha emas.
 */
export function monthlyRevenue(invoices, today, months = 6) {
  const [y, m] = today.split('-').map(Number);
  const keys = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  const rows = Object.fromEntries(keys.map((k) => [k, { month: k, invoiced: 0, collected: 0 }]));
  for (const inv of invoices) {
    if (inv.status === 'cancelled' || inv.status === 'draft') continue;
    const k = inv.date.slice(0, 7);
    if (rows[k]) rows[k].invoiced += inv.total;
    for (const p of inv.payments ?? []) {
      const pk = p.date.slice(0, 7);
      if (rows[pk]) rows[pk].collected += p.amount;
    }
  }
  return keys.map((k) => rows[k]);
}

/** Eng katta qarzdorlar (mijoz bo'yicha jamlangan) */
export function topDebtors(invoices, limit = 5) {
  const map = new Map();
  for (const inv of invoices) {
    if (inv.balance <= 0) continue;
    const key = inv.clientId ?? inv.client.name;
    const row = map.get(key) ?? { clientId: inv.clientId, name: inv.client.name, balance: 0, overdue: 0, count: 0 };
    row.balance += inv.balance;
    if (inv.status === 'overdue') row.overdue += inv.balance;
    row.count++;
    map.set(key, row);
  }
  // Qarz teng bo'lsa, muddati o'tgan qarzi kattarog'i oldinda
  return [...map.values()].sort((a, b) => b.balance - a.balance || b.overdue - a.overdue).slice(0, limit);
}

/**
 * DSO (Days Sales Outstanding) — o'rtacha necha kunda pul undiriladi.
 * To'liq to'langan hisoblar bo'yicha: hisob sanasidan oxirgi to'lovgacha.
 */
export function averageDaysToPay(invoices) {
  const paid = invoices.filter((i) => i.status === 'paid' && i.payments?.length);
  if (!paid.length) return null;
  const days = paid.map((i) => daysBetween(i.date, i.payments.map((p) => p.date).sort().at(-1)));
  return Math.round(days.reduce((a, b) => a + b, 0) / days.length);
}

/** Asosiy ko'rsatkichlar (KPI) */
export function kpis(invoices, today) {
  const monthStart = `${today.slice(0, 7)}-01`;
  const active = invoices.filter((i) => i.status !== 'cancelled' && i.status !== 'draft');
  const sum = (arr, f) => arr.reduce((s, x) => s + f(x), 0);
  return {
    outstanding: sum(active, (i) => i.balance),
    overdue: sum(active.filter((i) => i.status === 'overdue'), (i) => i.balance),
    overdueCount: active.filter((i) => i.status === 'overdue').length,
    collectedThisMonth: sum(active, (i) => sum((i.payments ?? []).filter((p) => p.date >= monthStart), (p) => p.amount)),
    invoicedThisMonth: sum(active.filter((i) => i.date >= monthStart), (i) => i.total),
    dueSoon: active.filter((i) => i.balance > 0 && i.status !== 'overdue' && i.due <= addDays(today, 7)).length,
    dso: averageDaysToPay(active),
  };
}
