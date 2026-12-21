<script setup>
// =============================================================
// Hisob-fakturalar ro'yxati: qidiruv, status filtri (soni bilan),
// mijoz filtri, saralash, sahifalash va CSV eksport.
// Filtrlar URL query'da saqlanadi — havolani ulashsa, xuddi shu
// ko'rinish ochiladi, "orqaga" tugmasi ham to'g'ri ishlaydi.
// =============================================================
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useBilling } from '../stores/billing.js';
import { STATUS_LABELS } from '../domain/invoice.js';
import { money } from '../domain/money.js';
import { formatDate } from '../domain/dates.js';
import { invoicesToCsv } from '../domain/csv.js';
import { download } from '../composables/toast.js';
import StatusBadge from '../components/StatusBadge.vue';
import PaymentDialog from '../components/PaymentDialog.vue';

const store = useBilling();
const route = useRoute();
const router = useRouter();
const PAGE_SIZE = 10;

const q = ref(route.query.q ?? '');
const status = computed(() => route.query.status ?? 'all');
const clientId = computed(() => (route.query.client ? Number(route.query.client) : null));
const sort = computed(() => route.query.sort ?? 'date');
const page = computed(() => Number(route.query.page ?? 1));
const paying = ref(null);

/** query'ni yangilash (sahifa raqami filtr o'zgarganda 1 ga qaytadi) */
const setQuery = (patch) => router.replace({ query: { ...route.query, page: undefined, ...patch } });
let timer;
watch(q, (v) => {
  clearTimeout(timer);
  timer = setTimeout(() => setQuery({ q: v || undefined }), 200); // debounce
});

const client = computed(() => store.clients.find((c) => c.id === clientId.value));

const SORTS = {
  date: (a, b) => b.date.localeCompare(a.date) || b.id - a.id,
  due: (a, b) => a.due.localeCompare(b.due),
  total: (a, b) => b.total - a.total,
  balance: (a, b) => b.balance - a.balance,
};

const filtered = computed(() => {
  const needle = (route.query.q ?? '').toString().trim().toLowerCase();
  return store.enriched
    .filter((i) => status.value === 'all' || i.status === status.value)
    .filter((i) => !clientId.value || i.clientId === clientId.value)
    .filter((i) => !needle || [i.number, i.client.name, i.client.inn].some((s) => s?.toLowerCase().includes(needle)))
    .sort(SORTS[sort.value] ?? SORTS.date);
});
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)));
const visible = computed(() => filtered.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE));
const sumBalance = computed(() => filtered.value.reduce((s, i) => s + i.balance, 0));

function exportCsv() {
  download(`hisob-fakturalar-${store.today}.csv`, invoicesToCsv(filtered.value), 'text/csv;charset=utf-8');
}
</script>

<template>
  <div class="page">
    <header class="page-head">
      <div>
        <h1>Hisob-fakturalar</h1>
        <p class="muted">{{ filtered.length }} ta · qoldiq {{ money(sumBalance) }}</p>
      </div>
      <div class="head-actions">
        <button class="btn ghost" :disabled="!filtered.length" @click="exportCsv">⬇ CSV</button>
        <RouterLink to="/invoices/new" class="btn primary">+ Yangi</RouterLink>
      </div>
    </header>

    <div class="tabs" role="tablist">
      <button
        v-for="(label, key) in { all: 'Barchasi', ...STATUS_LABELS }" :key="key" role="tab"
        :aria-selected="status === key" :class="{ active: status === key }"
        @click="setQuery({ status: key === 'all' ? undefined : key })"
      >{{ label }} <span class="count">{{ store.statusCounts[key] ?? 0 }}</span></button>
    </div>

    <div class="toolbar">
      <input v-model="q" type="search" placeholder="Raqam, mijoz yoki STIR bo'yicha qidirish…" aria-label="Qidirish" />
      <span v-if="client" class="chip active">
        {{ client.name }} <button aria-label="Mijoz filtrini olib tashlash" @click="setQuery({ client: undefined })">✕</button>
      </span>
      <select :value="sort" aria-label="Saralash" @change="setQuery({ sort: $event.target.value })">
        <option value="date">Yangi avval</option>
        <option value="due">Muddat bo'yicha</option>
        <option value="total">Summa bo'yicha</option>
        <option value="balance">Qoldiq bo'yicha</option>
      </select>
    </div>

    <div class="card flush">
      <table class="table">
        <thead>
          <tr>
            <th>Raqam</th><th>Mijoz</th><th>Sana</th><th>Muddat</th>
            <th class="num">Jami</th><th class="num">Qoldiq</th><th>Status</th><th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="inv in visible" :key="inv.id" data-testid="invoice-row">
            <td><RouterLink :to="`/invoices/${inv.id}`">{{ inv.number }}</RouterLink></td>
            <td>{{ inv.client.name }}<br /><small class="muted">{{ inv.client.inn }}</small></td>
            <td>{{ formatDate(inv.date) }}</td>
            <td>{{ formatDate(inv.due) }} <small v-if="inv.daysOverdue" class="red">+{{ inv.daysOverdue }}</small></td>
            <td class="num">{{ money(inv.total) }}</td>
            <td class="num"><b v-if="inv.balance">{{ money(inv.balance) }}</b><span v-else class="muted">—</span></td>
            <td><StatusBadge :status="inv.status" /></td>
            <td class="actions">
              <button v-if="inv.balance > 0" class="btn small" @click="paying = inv.id">To'lov</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!filtered.length" class="empty">Hech narsa topilmadi</p>
    </div>

    <nav v-if="pages > 1" class="pager" aria-label="Sahifalar">
      <button class="btn small ghost" :disabled="page <= 1" @click="router.replace({ query: { ...route.query, page: page - 1 } })">←</button>
      <span>{{ page }} / {{ pages }}</span>
      <button class="btn small ghost" :disabled="page >= pages" @click="router.replace({ query: { ...route.query, page: page + 1 } })">→</button>
    </nav>

    <PaymentDialog :invoice-id="paying" @close="paying = null" />
  </div>
</template>
