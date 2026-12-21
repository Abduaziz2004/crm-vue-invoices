<script setup>
// =============================================================
// Mijozlar bazasi: har bir mijoz bo'yicha jami hisob, to'langan,
// qarz va muddati o'tgan summa. Mijozni qo'shish/tahrirlash oynasi.
// =============================================================
import { computed, ref } from 'vue';
import { useBilling, ValidationError } from '../stores/billing.js';
import { money } from '../domain/money.js';
import { formatDate } from '../domain/dates.js';
import { attempt, toast } from '../composables/toast.js';

const store = useBilling();
const q = ref('');
const dlg = ref(null);
const form = ref({});
const errors = ref({});

const rows = computed(() => {
  const n = q.value.trim().toLowerCase();
  return store.clientStats
    .filter((c) => !n || c.name.toLowerCase().includes(n) || c.inn.includes(n))
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
});

function open(c = null) {
  form.value = c ? { id: c.id, name: c.name, inn: c.inn, phone: c.phone, email: c.email, address: c.address } : { name: '', inn: '', phone: '', email: '', address: '' };
  errors.value = {};
  dlg.value.showModal();
}
function submit() {
  try {
    store.saveClient({ ...form.value });
    toast('Mijoz saqlandi');
    dlg.value.close();
  } catch (e) {
    if (e instanceof ValidationError) errors.value = e.errors;
    else toast(e.message, 'error');
  }
}
function remove(c) {
  if (confirm(`${c.name} o'chirilsinmi?`)) attempt(() => store.removeClient(c.id), "Mijoz o'chirildi");
}
</script>

<template>
  <div class="page">
    <header class="page-head">
      <div>
        <h1>Mijozlar</h1>
        <p class="muted">{{ store.clients.length }} ta mijoz</p>
      </div>
      <button class="btn primary" data-testid="new-client" @click="open()">+ Mijoz qo'shish</button>
    </header>

    <div class="toolbar">
      <input v-model="q" type="search" placeholder="Nom yoki STIR…" aria-label="Mijozlarni qidirish" />
    </div>

    <div class="card flush">
      <table class="table">
        <thead>
          <tr><th>Mijoz</th><th>Aloqa</th><th class="num">Hisoblar</th><th class="num">Jami</th><th class="num">Qarz</th><th>Oxirgi hisob</th><th /></tr>
        </thead>
        <tbody>
          <tr v-for="c in rows" :key="c.id" data-testid="client-row">
            <td><b>{{ c.name }}</b><br /><small class="muted">{{ c.inn ? `STIR ${c.inn}` : 'STIR yo\'q' }}</small></td>
            <td><small>{{ c.phone }}<br />{{ c.email }}</small></td>
            <td class="num">
              <RouterLink :to="{ path: '/invoices', query: { client: c.id } }">{{ c.invoiceCount }}</RouterLink>
            </td>
            <td class="num">{{ money(c.billed) }}</td>
            <td class="num">
              <b v-if="c.balance" :class="{ red: c.overdue }">{{ money(c.balance) }}</b><span v-else class="muted">—</span>
            </td>
            <td>{{ formatDate(c.lastInvoice) }}</td>
            <td class="actions">
              <button class="btn small ghost" @click="open(c)">Tahrir</button>
              <button v-if="!c.invoiceCount" class="btn small ghost" aria-label="O'chirish" @click="remove(c)">✕</button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="empty">Mijoz topilmadi</p>
    </div>

    <dialog ref="dlg" class="dialog">
      <form @submit.prevent="submit">
        <h3>{{ form.id ? 'Mijozni tahrirlash' : 'Yangi mijoz' }}</h3>
        <label>Nomi <input v-model="form.name" required data-testid="c-name" />
          <small v-if="errors.name" class="error">{{ errors.name }}</small></label>
        <div class="row">
          <label>STIR <input v-model.trim="form.inn" maxlength="9" inputmode="numeric" />
            <small v-if="errors.inn" class="error">{{ errors.inn }}</small></label>
          <label>Telefon <input v-model="form.phone" type="tel" /></label>
        </div>
        <label>Email <input v-model="form.email" type="email" /></label>
        <label>Manzil <input v-model="form.address" /></label>
        <div class="form-actions">
          <span />
          <button type="button" class="btn ghost" @click="dlg.close()">Bekor</button>
          <button class="btn primary">Saqlash</button>
        </div>
      </form>
    </dialog>
  </div>
</template>
