<script setup>
// =============================================================
// To'lov kiritish oynasi (native <dialog>): qisman yoki to'liq to'lov.
// Summa sukut bo'yicha qoldiqqa teng; qoldiqdan ortiq kiritib bo'lmaydi.
// =============================================================
import { ref, watch } from 'vue';
import { PAYMENT_METHODS } from '../domain/invoice.js';
import { money } from '../domain/money.js';
import { useBilling } from '../stores/billing.js';
import { toast } from '../composables/toast.js';

const props = defineProps({ invoiceId: { type: Number, default: null } });
const emit = defineEmits(['close']);
const store = useBilling();

const dlg = ref(null);
const form = ref({});
const error = ref('');

// invoiceId berilganda oyna ochiladi
watch(
  () => props.invoiceId,
  (id) => {
    if (!id) return dlg.value?.close();
    const inv = store.enrichedById(id);
    form.value = { amount: inv.balance, date: store.today, method: 'bank', inv };
    error.value = '';
    dlg.value?.showModal();
  },
);

function submit() {
  try {
    store.addPayment(props.invoiceId, { amount: Number(form.value.amount), date: form.value.date, method: form.value.method });
    toast(`To'lov qabul qilindi: ${money(Number(form.value.amount))}`);
    emit('close');
  } catch (e) {
    error.value = e.message;
  }
}
</script>

<template>
  <dialog ref="dlg" class="dialog" @close="emit('close')" @cancel="emit('close')">
    <form v-if="form.inv" method="dialog" @submit.prevent="submit">
      <h3>To'lov qabul qilish</h3>
      <p class="muted">{{ form.inv.number }} · {{ form.inv.client.name }}<br />Qoldiq: <b>{{ money(form.inv.balance) }}</b></p>
      <label>Summa (so'm)
        <input v-model.number="form.amount" type="number" min="1" step="1" required data-testid="pay-amount" />
      </label>
      <div class="quick">
        <button type="button" class="chip" @click="form.amount = form.inv.balance">To'liq</button>
        <button type="button" class="chip" @click="form.amount = Math.round(form.inv.balance / 2)">50%</button>
      </div>
      <div class="row">
        <label>Sana <input v-model="form.date" type="date" :max="store.today" required /></label>
        <label>Usul
          <select v-model="form.method">
            <option v-for="(label, key) in PAYMENT_METHODS" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
      </div>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="form-actions">
        <span />
        <button type="button" class="btn ghost" @click="emit('close')">Bekor</button>
        <button class="btn primary" data-testid="pay-submit">Qabul qilish</button>
      </div>
    </form>
  </dialog>
</template>
