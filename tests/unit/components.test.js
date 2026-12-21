// Komponent testlari: haqiqiy router + Pinia bilan mount qilinadi
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import App from '../../src/App.vue';
import { createAppRouter } from '../../src/router.js';
import { useBilling } from '../../src/stores/billing.js';
import InvoicePaper from '../../src/components/InvoicePaper.vue';
import BarChart from '../../src/components/BarChart.vue';
import { toasts } from '../../src/composables/toast.js';

// jsdom'da <dialog> metodlari yo'q
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; this.dispatchEvent(new Event('close')); };
window.scrollTo = () => {}; // router scrollBehavior uchun

let pinia;
async function mountAt(path) {
  const router = createAppRouter(createMemoryHistory());
  router.push(path);
  await router.isReady();
  const wrapper = mount(App, { global: { plugins: [pinia, router] }, attachTo: document.body });
  await flushPromises();
  return { wrapper, router, store: useBilling() };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 22, 10, 0));
  localStorage.clear();
  document.body.innerHTML = '';
  toasts.splice(0);
  pinia = createPinia();
  setActivePinia(pinia);
});

describe('InvoicePaper', () => {
  const seller = { name: 'SmartCRM MChJ', inn: '300000001', address: 'Toshkent', account: '2020', bank: 'Bank', mfo: '00974', director: 'A' };
  const invoice = {
    number: 'INV-1', date: '2026-12-01', due: '2026-12-15', discount: 10, note: 'Shartnoma 15',
    client: { name: 'Korzinka', inn: '301234567' },
    items: [
      { name: 'Litsenziya', unit: 'oy', qty: 2, price: 1_000_000, vatRate: 12 },
      { name: 'Server', unit: 'oy', qty: 1, price: 500_000, vatRate: 0 },
    ],
  };

  it('qatorlar, chegirma, QQS va so\'z bilan summani chiqaradi', () => {
    const w = mount(InvoicePaper, { props: { invoice, seller, status: 'paid' } });
    const text = w.text();
    expect(text).toContain('Chegirma 10%');
    expect(text).toContain('QQS 12%');
    expect(text).toContain('QQSsiz');
    expect(w.get('[data-testid=paper-total]').text()).toBe("2 466 000 so'm");
    expect(text).toContain("ikki million to'rt yuz oltmish olti ming so'm");
    expect(text).toContain("TO'LANGAN");
    expect(text).toContain('Shartnoma 15');
  });

  it('status muhrlari', () => {
    expect(mount(InvoicePaper, { props: { invoice, seller, status: 'cancelled' } }).text()).toContain('BEKOR QILINGAN');
    expect(mount(InvoicePaper, { props: { invoice, seller, status: 'draft' } }).text()).toContain('QORALAMA');
  });
});

describe('BarChart', () => {
  it('har oy uchun ikki ustun va "chiroyli" o\'q maksimumi', () => {
    const data = [
      { month: '2026-11', invoiced: 3_700_000, collected: 1_000_000 },
      { month: '2026-12', invoiced: 0, collected: 0 },
    ];
    const w = mount(BarChart, { props: { data } });
    expect(w.findAll('rect.bar')).toHaveLength(4);
    expect(w.text()).toContain('5 mln'); // 3.7 mln → 5 mln ga yaxlitlanadi
    expect(w.text()).toContain('noy');
  });
});

describe('Ilova', () => {
  it('dashboard KPI va menyudagi muddati o\'tganlar soni', async () => {
    const { wrapper, store } = await mountAt('/');
    expect(wrapper.find('[data-testid=kpi-outstanding]').text()).toContain('mln');
    expect(wrapper.find('.pill').text()).toBe(String(store.kpi.overdueCount));
    expect(document.title).toBe('Dashboard · InvoiceCRM');
  });

  it('ro\'yxat: status filtri va qidiruv URL query orqali', async () => {
    const { wrapper, router, store } = await mountAt('/invoices?status=paid');
    const rows = wrapper.findAll('[data-testid=invoice-row]');
    expect(rows.length).toBe(Math.min(10, store.statusCounts.paid));
    rows.forEach((r) => expect(r.find('.badge').attributes('data-status')).toBe('paid'));

    await router.replace('/invoices?q=uzum');
    await flushPromises();
    const found = wrapper.findAll('[data-testid=invoice-row]');
    expect(found.length).toBeGreaterThan(0);
    found.forEach((r) => expect(r.text()).toContain('Uzum'));

    await router.replace('/invoices?q=mavjud-emas');
    await flushPromises();
    expect(wrapper.text()).toContain('Hech narsa topilmadi');
  });

  it('muharrir: xatolarni maydon ostida ko\'rsatadi, to\'g\'ri formani saqlaydi', async () => {
    const { wrapper, router, store } = await mountAt('/invoices/new');
    const count = store.invoices.length;

    await wrapper.get('[data-testid=f-inn]').setValue('123');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(wrapper.text()).toContain('Mijoz nomini kiriting');
    expect(wrapper.text()).toContain('STIR 9 ta raqamdan iborat');
    expect(wrapper.get('[data-testid=f-client]').attributes('aria-invalid')).toBe('true');
    expect(store.invoices).toHaveLength(count);

    await wrapper.get('[data-testid=f-client]').setValue('Korzinka MChJ');
    await wrapper.get('[data-testid=f-client]').trigger('change'); // STIR avtomatik to'ladi
    expect(wrapper.get('[data-testid=f-inn]').element.value).toBe('301234567');
    const row = wrapper.get('[data-testid=item-row]');
    await row.findAll('input')[0].setValue('Audit');
    await row.findAll('input')[2].setValue(2_000_000);
    expect(wrapper.get('[data-testid=paper-total]').text()).toBe("2 240 000 so'm"); // jonli ko'rinish
    await wrapper.get('form').trigger('submit');
    await flushPromises();

    expect(store.invoices).toHaveLength(count + 1);
    // detal sahifasi "lazy" chunk — yuklanishini kutamiz
    await vi.waitFor(() => expect(router.currentRoute.value.path).toMatch(/^\/invoices\/\d+$/));
    expect(toasts.at(-1).text).toMatch(/saqlandi/);
  });

  it('detal: to\'lanmagan hisobga to\'lov qabul qilish va "TO\'LANGAN" muhri', async () => {
    const { wrapper, router, store } = await mountAt('/');
    const target = store.enriched.find((i) => i.status === 'overdue');
    await router.push(`/invoices/${target.id}`);
    await flushPromises();
    await wrapper.get('[data-testid=add-payment]').trigger('click');
    await flushPromises();
    // sukut bo'yicha summa = qoldiq
    expect(Number(wrapper.get('[data-testid=pay-amount]').element.value)).toBe(target.balance);
    await wrapper.get('[data-testid=pay-submit]').trigger('submit');
    await flushPromises();
    expect(store.enrichedById(target.id).status).toBe('paid');
    expect(wrapper.get('[data-testid=invoice-paper]').text()).toContain("TO'LANGAN");
    expect(wrapper.get('[data-testid=balance]').text()).toBe("0 so'm");
  });

  it('noma\'lum hisob va eski v1 havolalari', async () => {
    const { wrapper, router } = await mountAt('/invoices/9999');
    expect(wrapper.text()).toContain('topilmadi');
    await router.push('/invoice/3');
    expect(router.currentRoute.value.path).toBe('/invoices/3');
    await router.push('/yoq-sahifa');
    expect(router.currentRoute.value.path).toBe('/');
  });
});
