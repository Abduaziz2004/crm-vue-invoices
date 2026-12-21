<script setup>
// =============================================================
// Hisob-faktura muharriri: chap tomonda forma, o'ngda jonli
// ko'rinish (preview). "Chop etish" — brauzer orqali PDF saqlash.
// =============================================================
import { computed, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { calcTotals, useInvoices, VAT_RATE } from '../stores/invoices';
import { amountInWords, money } from '../utils/money';

const props = defineProps({ id: String });
const store = useInvoices();
const router = useRouter();

const today = new Date().toISOString().slice(0, 10);
const in14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);

// Tahrirlashda asl obyektni buzmaslik uchun chuqur nusxa olamiz
const existing = props.id && store.list.find((x) => x.id === Number(props.id));
const inv = reactive(
  existing
    ? JSON.parse(JSON.stringify(existing))
    : { number: store.nextNumber, client: '', inn: '', date: today, due: in14, status: 'sent',
        discount: 0, withVat: true, items: [{ name: '', qty: 1, price: 0 }] }
);

// computed — har qanday maydon o'zgarsa, summalar avtomatik qayta hisoblanadi
const totals = computed(() => calcTotals(inv));
const valid = computed(() => inv.client.trim() && inv.items.every((i) => i.name.trim() && i.qty > 0));

// Template ichida `window` mavjud emas, shuning uchun alohida funksiya
const printPage = () => window.print();
const addItem = () => inv.items.push({ name: '', qty: 1, price: 0 });
const removeItem = (i) => inv.items.length > 1 && inv.items.splice(i, 1);

function save() {
  store.save(inv);
  router.push('/');
}
function remove() {
  if (confirm("Hisob-fakturani o'chirasizmi?")) {
    store.remove(inv.id);
    router.push('/');
  }
}
</script>

<template>
  <div class="editor">
    <!-- ======== Forma ======== -->
    <form class="card no-print" @submit.prevent="save">
      <h2>{{ inv.id ? 'Tahrirlash' : 'Yangi hisob-faktura' }}</h2>
      <div class="row">
        <label>Raqam <input v-model="inv.number" /></label>
        <label>Sana <input type="date" v-model="inv.date" /></label>
        <label>To'lov muddati <input type="date" v-model="inv.due" /></label>
      </div>
      <div class="row">
        <label>Mijoz <input v-model="inv.client" placeholder="Kompaniya nomi" required /></label>
        <label>STIR <input v-model="inv.inn" maxlength="9" placeholder="9 raqam" /></label>
      </div>

      <h3>Xizmat / mahsulotlar</h3>
      <div v-for="(it, i) in inv.items" :key="i" class="item">
        <input v-model="it.name" placeholder="Nomi" />
        <input v-model.number="it.qty" type="number" min="1" />
        <input v-model.number="it.price" type="number" min="0" step="1000" />
        <button type="button" class="btn small ghost" @click="removeItem(i)">✕</button>
      </div>
      <button type="button" class="btn ghost" @click="addItem">+ Qator qo'shish</button>

      <div class="row">
        <label>Chegirma (%) <input v-model.number="inv.discount" type="number" min="0" max="100" /></label>
        <label class="check"><input type="checkbox" v-model="inv.withVat" /> QQS {{ VAT_RATE * 100 }}%</label>
      </div>

      <div class="form-actions">
        <button v-if="inv.id" type="button" class="btn danger" @click="remove">O'chirish</button>
        <span />
        <button type="button" class="btn ghost" @click="printPage">🖨 Chop etish / PDF</button>
        <button class="btn primary" :disabled="!valid">Saqlash</button>
      </div>
    </form>

    <!-- ======== Jonli ko'rinish (chop etiladigan qism) ======== -->
    <article class="card paper">
      <header>
        <div><h1>HISOB-FAKTURA</h1><p>№ {{ inv.number }} · {{ inv.date }}</p></div>
        <div class="seller"><b>SmartCRM MChJ</b><br />STIR 300000001<br />Toshkent sh.</div>
      </header>
      <p><b>Xaridor:</b> {{ inv.client || '—' }} <span v-if="inv.inn">(STIR {{ inv.inn }})</span></p>
      <table>
        <thead><tr><th>#</th><th>Nomi</th><th>Soni</th><th>Narxi</th><th>Summa</th></tr></thead>
        <tbody>
          <tr v-for="(it, i) in inv.items" :key="i">
            <td>{{ i + 1 }}</td><td>{{ it.name }}</td><td>{{ it.qty }}</td>
            <td>{{ money(it.price) }}</td><td>{{ money(it.qty * it.price) }}</td>
          </tr>
        </tbody>
      </table>
      <dl class="totals">
        <dt>Oraliq summa</dt><dd>{{ money(totals.subtotal) }}</dd>
        <template v-if="inv.discount"><dt>Chegirma {{ inv.discount }}%</dt><dd>−{{ money(totals.discount) }}</dd></template>
        <template v-if="inv.withVat"><dt>QQS 12%</dt><dd>{{ money(totals.vat) }}</dd></template>
        <dt class="grand">Jami</dt><dd class="grand">{{ money(totals.total) }}</dd>
      </dl>
      <p class="words">Summa so'z bilan: <i>{{ amountInWords(totals.total) }} so'm</i></p>
      <p class="muted">To'lov muddati: {{ inv.due }}</p>
    </article>
  </div>
</template>
