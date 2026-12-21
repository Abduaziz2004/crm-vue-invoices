<script setup>
// =============================================================
// Hisob-faktura sahifasi: blank (chop etish/PDF), to'lovlar tarixi,
// audit jurnali va amallar: yuborish, to'lov, nusxa, bekor qilish.
// =============================================================
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useBilling } from '../stores/billing.js';
import { PAYMENT_METHODS } from '../domain/invoice.js';
import { money } from '../domain/money.js';
import { formatDate } from '../domain/dates.js';
import { attempt } from '../composables/toast.js';
import InvoicePaper from '../components/InvoicePaper.vue';
import StatusBadge from '../components/StatusBadge.vue';
import PaymentDialog from '../components/PaymentDialog.vue';

const props = defineProps({ id: { type: String, required: true } });
const store = useBilling();
const router = useRouter();
const paying = ref(null);

const inv = computed(() => store.enrichedById(props.id));
const progress = computed(() => (inv.value.total ? Math.min(100, (inv.value.paid / inv.value.total) * 100) : 0));

const print = () => window.print();

function duplicate() {
  const id = attempt(() => store.duplicate(inv.value.id), 'Nusxa yaratildi (qoralama)');
  if (id) router.push(`/invoices/${id}/edit`);
}
function cancel() {
  if (confirm(`${inv.value.number} bekor qilinsinmi? Bu amalni qaytarib bo'lmaydi.`)) {
    attempt(() => store.cancel(inv.value.id), 'Hisob-faktura bekor qilindi');
  }
}
function remove() {
  if (confirm("Qoralama o'chirilsinmi?") && attempt(() => (store.remove(inv.value.id), true), "O'chirildi")) {
    router.push('/invoices');
  }
}
function removePayment(p) {
  if (confirm(`${money(p.amount)} to'lov bekor qilinsinmi?`)) {
    attempt(() => store.removePayment(inv.value.id, p.id), "To'lov bekor qilindi");
  }
}
</script>

<template>
  <div v-if="!inv" class="page">
    <div class="card empty">
      <h2>Hisob-faktura topilmadi</h2>
      <RouterLink to="/invoices" class="btn">← Ro'yxatga qaytish</RouterLink>
    </div>
  </div>

  <div v-else class="detail">
    <div class="detail-side no-print">
      <div class="card">
        <div class="detail-title">
          <h1>{{ inv.number }}</h1>
          <StatusBadge :status="inv.status" />
        </div>
        <p class="muted">{{ inv.client.name }}</p>

        <div class="progress" :aria-label="`${Math.round(progress)}% to'langan`">
          <div :style="{ width: `${progress}%` }" />
        </div>
        <dl class="mini">
          <dt>Jami</dt><dd>{{ money(inv.total) }}</dd>
          <dt>To'langan</dt><dd>{{ money(inv.paid) }}</dd>
          <dt>Qoldiq</dt><dd data-testid="balance"><b>{{ money(inv.balance) }}</b></dd>
          <template v-if="inv.daysOverdue"><dt>Kechikish</dt><dd class="red">{{ inv.daysOverdue }} kun</dd></template>
        </dl>

        <div class="stack">
          <button v-if="inv.status === 'draft'" class="btn primary" data-testid="send" @click="attempt(() => store.send(inv.id), 'Yuborildi')">📨 Mijozga yuborish</button>
          <button v-if="inv.balance > 0" class="btn primary" data-testid="add-payment" @click="paying = inv.id">💳 To'lov qabul qilish</button>
          <button class="btn ghost" data-testid="print" @click="print">🖨 Chop etish / PDF</button>
          <RouterLink v-if="inv.status !== 'cancelled' && inv.status !== 'paid'" :to="`/invoices/${inv.id}/edit`" class="btn ghost">✏️ Tahrirlash</RouterLink>
          <button class="btn ghost" data-testid="duplicate" @click="duplicate">⧉ Nusxa olish</button>
          <button v-if="inv.status === 'draft'" class="btn danger" @click="remove">O'chirish</button>
          <button v-else-if="inv.status !== 'cancelled' && !inv.payments.length" class="btn danger" @click="cancel">Bekor qilish</button>
        </div>
      </div>

      <div class="card">
        <h2>To'lovlar</h2>
        <ul class="payments">
          <li v-for="p in inv.payments" :key="p.id" data-testid="payment">
            <div><b>{{ money(p.amount) }}</b><small class="muted">{{ formatDate(p.date) }} · {{ PAYMENT_METHODS[p.method] }}</small></div>
            <button class="btn small ghost" aria-label="To'lovni bekor qilish" @click="removePayment(p)">✕</button>
          </li>
          <li v-if="!inv.payments.length" class="muted">Hali to'lov yo'q</li>
        </ul>
      </div>

      <div class="card">
        <h2>Tarix</h2>
        <ol class="timeline">
          <li v-for="(h, i) in [...inv.history].reverse()" :key="i"><small>{{ formatDate(h.at) }}</small>{{ h.text }}</li>
        </ol>
      </div>
    </div>

    <InvoicePaper :invoice="inv" :seller="store.settings.seller" :status="inv.status" />
    <PaymentDialog :invoice-id="paying" @close="paying = null" />
  </div>
</template>
