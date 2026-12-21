<script setup>
// Hisob-fakturalar ro'yxati: statistika kartalari, status filtri, tezkor amallar
import { useInvoices } from '../stores/invoices';
import { money } from '../utils/money';

const store = useInvoices();

const STATUS = {
  all: 'Barchasi', sent: 'Yuborilgan', paid: "To'langan", overdue: "Muddati o'tgan",
};
</script>

<template>
  <section class="stats">
    <div class="card green"><span>To'langan</span><b>{{ money(store.stats.paid) }}</b></div>
    <div class="card blue"><span>Kutilmoqda</span><b>{{ money(store.stats.pending) }}</b></div>
    <div class="card red"><span>Muddati o'tgan</span><b>{{ money(store.stats.overdue) }}</b></div>
  </section>

  <div class="tabs">
    <button
      v-for="(label, key) in STATUS" :key="key"
      :class="{ active: store.filter === key }"
      @click="store.filter = key"
    >{{ label }}</button>
  </div>

  <div class="card">
    <table>
      <thead>
        <tr><th>Raqam</th><th>Mijoz</th><th>Sana</th><th>Muddat</th><th>Summa</th><th>Status</th><th></th></tr>
      </thead>
      <TransitionGroup tag="tbody" name="fade">
        <tr v-for="inv in store.filtered" :key="inv.id">
          <td><RouterLink :to="`/invoice/${inv.id}`">{{ inv.number }}</RouterLink></td>
          <td>{{ inv.client }}</td>
          <td>{{ inv.date }}</td>
          <td>{{ inv.due }}</td>
          <td><b>{{ money(inv.total) }}</b></td>
          <td><span :class="['badge', inv.status]">{{ STATUS[inv.status] }}</span></td>
          <td class="actions">
            <button v-if="inv.status !== 'paid'" class="btn small" @click="store.markPaid(inv.id)">✓ To'landi</button>
          </td>
        </tr>
      </TransitionGroup>
    </table>
    <p v-if="!store.filtered.length" class="empty">Hisob-fakturalar yo'q</p>
  </div>
</template>
