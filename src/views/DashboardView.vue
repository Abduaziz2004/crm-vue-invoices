<script setup>
// =============================================================
// Moliyaviy dashboard: KPI kartalar, oylik tushum grafigi,
// debitorlik qarzi yoshi (aging) va eng katta qarzdorlar.
// =============================================================
import { computed, ref } from 'vue';
import { useBilling } from '../stores/billing.js';
import { compactMoney, money } from '../domain/money.js';
import { formatDate } from '../domain/dates.js';
import { AGING_BUCKETS } from '../domain/reports.js';
import BarChart from '../components/BarChart.vue';
import StatusBadge from '../components/StatusBadge.vue';
import PaymentDialog from '../components/PaymentDialog.vue';

const store = useBilling();
const paying = ref(null);

const agingMax = computed(() => Math.max(1, ...Object.values(store.aging)));

/** Diqqat talab qiladigan hisoblar: muddati o'tgan yoki 7 kun ichida to'lanishi kerak */
const attention = computed(() =>
  store.enriched
    .filter((i) => i.balance > 0)
    .sort((a, b) => a.due.localeCompare(b.due))
    .slice(0, 6),
);
</script>

<template>
  <div class="page">
    <header class="page-head">
      <div>
        <h1>Dashboard</h1>
        <p class="muted">Bugun: {{ formatDate(store.today) }}</p>
      </div>
      <RouterLink to="/invoices/new" class="btn primary">+ Yangi hisob-faktura</RouterLink>
    </header>

    <section class="kpis">
      <div class="kpi" data-testid="kpi-outstanding">
        <span>Undirilishi kerak</span>
        <b>{{ compactMoney(store.kpi.outstanding) }}</b>
        <small>{{ money(store.kpi.outstanding) }}</small>
      </div>
      <div class="kpi danger">
        <span>Muddati o'tgan</span>
        <b>{{ compactMoney(store.kpi.overdue) }}</b>
        <small>{{ store.kpi.overdueCount }} ta hisob</small>
      </div>
      <div class="kpi success">
        <span>Shu oy tushum</span>
        <b>{{ compactMoney(store.kpi.collectedThisMonth) }}</b>
        <small>Yozilgan: {{ compactMoney(store.kpi.invoicedThisMonth) }}</small>
      </div>
      <div class="kpi">
        <span>O'rtacha undirish muddati</span>
        <b>{{ store.kpi.dso ?? '—' }} <em v-if="store.kpi.dso !== null">kun</em></b>
        <small>{{ store.kpi.dueSoon }} ta hisob 7 kun ichida</small>
      </div>
    </section>

    <section class="grid-2">
      <div class="card">
        <h2>Oxirgi 6 oy</h2>
        <BarChart :data="store.revenue" />
      </div>

      <div class="card">
        <h2>Debitorlik qarzi yoshi</h2>
        <ul class="aging">
          <li v-for="b in AGING_BUCKETS" :key="b.key" :class="b.key">
            <span>{{ b.label }}</span>
            <div class="track"><div class="fill" :style="{ width: `${(store.aging[b.key] / agingMax) * 100}%` }" /></div>
            <b>{{ compactMoney(store.aging[b.key]) }}</b>
          </li>
        </ul>
        <h3>Eng katta qarzdorlar</h3>
        <ol class="debtors">
          <li v-for="d in store.debtors" :key="d.name">
            <RouterLink :to="{ path: '/invoices', query: { client: d.clientId } }">{{ d.name }}</RouterLink>
            <span class="muted">{{ d.count }} ta</span>
            <b :class="{ red: d.overdue }">{{ money(d.balance) }}</b>
          </li>
          <li v-if="!store.debtors.length" class="muted">Qarzdorlar yo'q 🎉</li>
        </ol>
      </div>
    </section>

    <section class="card scroll">
      <h2>Diqqat talab qiladi</h2>
      <table class="table">
        <thead><tr><th>Raqam</th><th>Mijoz</th><th>Muddat</th><th class="num">Qoldiq</th><th>Status</th><th /></tr></thead>
        <tbody>
          <tr v-for="inv in attention" :key="inv.id">
            <td><RouterLink :to="`/invoices/${inv.id}`">{{ inv.number }}</RouterLink></td>
            <td>{{ inv.client.name }}</td>
            <td>{{ formatDate(inv.due) }} <small v-if="inv.daysOverdue" class="red">+{{ inv.daysOverdue }} kun</small></td>
            <td class="num"><b>{{ money(inv.balance) }}</b></td>
            <td><StatusBadge :status="inv.status" /></td>
            <td class="actions"><button class="btn small" @click="paying = inv.id">To'lov</button></td>
          </tr>
        </tbody>
      </table>
    </section>

    <PaymentDialog :invoice-id="paying" @close="paying = null" />
  </div>
</template>
