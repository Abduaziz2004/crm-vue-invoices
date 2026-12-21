<script setup>
// =============================================================
// Hisob-faktura muharriri: chapda forma, o'ngda jonli blank.
// Yangi hisob, tahrirlash va "qoralama sifatida saqlash" shu yerda.
// Xatolar domain/validateInvoice'dan keladi va har bir maydon
// ostida ko'rsatiladi.
// =============================================================
import { computed, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useBilling, ValidationError } from '../stores/billing.js';
import { clone, emptyItem, UNITS, VAT_RATES } from '../domain/invoice.js';
import { addDays, daysBetween } from '../domain/dates.js';
import { toast } from '../composables/toast.js';
import InvoicePaper from '../components/InvoicePaper.vue';

const props = defineProps({ id: { type: String, default: null } });
const store = useBilling();
const router = useRouter();

// Tahrirlashda asl obyektni buzmaslik uchun nusxa bilan ishlaymiz
const existing = props.id ? store.byId(props.id) : null;
const inv = reactive(
  existing
    ? clone(existing)
    : {
        number: store.suggestNumber(),
        client: { name: '', inn: '', address: '' },
        date: store.today,
        due: addDays(store.today, store.settings.termDays),
        status: 'sent',
        discount: 0,
        note: '',
        items: [emptyItem(store.settings.defaultVat)],
      },
);
const errors = ref({});
const err = (k) => errors.value[k];

/** Mijoz tanlanganda STIR va manzil avtomatik to'ldiriladi */
function pickClient() {
  const c = store.clients.find((x) => x.name.toLowerCase() === inv.client.name.trim().toLowerCase());
  if (c) Object.assign(inv.client, { name: c.name, inn: c.inn, address: c.address });
}

const termDays = computed({
  get: () => Math.max(0, daysBetween(inv.date, inv.due)),
  set: (d) => (inv.due = addDays(inv.date, Number(d) || 0)),
});

const addItem = () => inv.items.push(emptyItem(store.settings.defaultVat));
const removeItem = (i) => inv.items.length > 1 && inv.items.splice(i, 1);

function save(asDraft = false) {
  if (!existing) inv.status = asDraft ? 'draft' : 'sent';
  try {
    const id = store.saveInvoice(inv);
    toast(asDraft ? 'Qoralama saqlandi' : 'Hisob-faktura saqlandi');
    router.push(`/invoices/${id}`);
  } catch (e) {
    if (e instanceof ValidationError) {
      errors.value = e.errors;
      toast('Formadagi xatolarni tuzating', 'error');
    } else toast(e.message, 'error');
  }
}
</script>

<template>
  <div class="editor">
    <form class="card no-print" novalidate @submit.prevent="save(false)">
      <h1>{{ existing ? `${existing.number} — tahrirlash` : 'Yangi hisob-faktura' }}</h1>

      <div class="row">
        <label>Raqam
          <input v-model="inv.number" :aria-invalid="!!err('number')" data-testid="f-number" />
          <small v-if="err('number')" class="error">{{ err('number') }}</small>
        </label>
        <label>Sana
          <input v-model="inv.date" type="date" />
          <small v-if="err('date')" class="error">{{ err('date') }}</small>
        </label>
        <label>Muddat (kun)
          <input v-model.number="termDays" type="number" min="0" max="365" />
        </label>
        <label>To'lov muddati
          <input v-model="inv.due" type="date" :min="inv.date" />
          <small v-if="err('due')" class="error">{{ err('due') }}</small>
        </label>
      </div>

      <div class="row">
        <label class="grow">Mijoz
          <input
            v-model="inv.client.name" list="clients" placeholder="Kompaniya nomi" autocomplete="off"
            :aria-invalid="!!err('client')" data-testid="f-client" @change="pickClient"
          />
          <datalist id="clients"><option v-for="c in store.clients" :key="c.id" :value="c.name" /></datalist>
          <small v-if="err('client')" class="error">{{ err('client') }}</small>
        </label>
        <label>STIR
          <input v-model.trim="inv.client.inn" inputmode="numeric" maxlength="9" placeholder="9 raqam" :aria-invalid="!!err('inn')" data-testid="f-inn" />
          <small v-if="err('inn')" class="error">{{ err('inn') }}</small>
        </label>
      </div>
      <label>Manzil <input v-model="inv.client.address" placeholder="Ixtiyoriy" /></label>

      <h2>Xizmat va mahsulotlar</h2>
      <div class="items-head"><span>Nomi</span><span>O'lch.</span><span>Soni</span><span>Narxi</span><span>QQS</span><span /></div>
      <div v-for="(it, i) in inv.items" :key="i" class="item" data-testid="item-row">
        <input v-model="it.name" placeholder="Nomi" :aria-invalid="!!err(`items.${i}.name`)" :aria-label="`${i + 1}-qator nomi`" />
        <select v-model="it.unit" aria-label="O'lchov birligi"><option v-for="u in UNITS" :key="u">{{ u }}</option></select>
        <input v-model.number="it.qty" type="number" min="0.01" step="any" :aria-invalid="!!err(`items.${i}.qty`)" aria-label="Soni" />
        <input v-model.number="it.price" type="number" min="0" step="1000" :aria-invalid="!!err(`items.${i}.price`)" aria-label="Narxi" />
        <select v-model.number="it.vatRate" aria-label="QQS stavkasi">
          <option v-for="r in VAT_RATES" :key="r" :value="r">{{ r ? `${r}%` : 'Yo\'q' }}</option>
        </select>
        <button type="button" class="btn small ghost" :disabled="inv.items.length === 1" aria-label="Qatorni o'chirish" @click="removeItem(i)">✕</button>
      </div>
      <small v-if="err('items')" class="error">{{ err('items') }}</small>
      <button type="button" class="btn ghost" data-testid="add-item" @click="addItem">+ Qator qo'shish</button>

      <div class="row">
        <label>Chegirma (%)
          <input v-model.number="inv.discount" type="number" min="0" max="100" />
          <small v-if="err('discount')" class="error">{{ err('discount') }}</small>
        </label>
        <label class="grow">Izoh <input v-model="inv.note" placeholder="Masalan: shartnoma № 15/2026" /></label>
      </div>

      <div class="form-actions">
        <RouterLink :to="existing ? `/invoices/${existing.id}` : '/invoices'" class="btn ghost">Bekor</RouterLink>
        <span />
        <button v-if="!existing" type="button" class="btn ghost" data-testid="save-draft" @click="save(true)">Qoralama</button>
        <button class="btn primary" data-testid="save">{{ existing ? 'Saqlash' : 'Saqlash va yuborish' }}</button>
      </div>
    </form>

    <div class="preview">
      <p class="muted no-print">Jonli ko'rinish</p>
      <InvoicePaper :invoice="inv" :seller="store.settings.seller" />
    </div>
  </div>
</template>
