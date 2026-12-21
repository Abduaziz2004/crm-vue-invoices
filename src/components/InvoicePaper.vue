<script setup>
// =============================================================
// Chop etiladigan hisob-faktura blanki. Muharrirdagi jonli ko'rinish
// va detal sahifasi aynan shu komponentdan foydalanadi — ekranda
// ko'ringan narsa PDF'da ham xuddi shunday chiqadi.
// =============================================================
import { computed } from 'vue';
import { calcLine, calcTotals } from '../domain/invoice.js';
import { amountInWords, money, formatNumber } from '../domain/money.js';
import { formatDate } from '../domain/dates.js';

const props = defineProps({
  invoice: { type: Object, required: true },
  seller: { type: Object, required: true },
  /** Hisoblangan status (paid bo'lsa "TO'LANGAN" muhri chiqadi) */
  status: { type: String, default: '' },
});

const totals = computed(() => calcTotals(props.invoice));
const lines = computed(() => props.invoice.items.map((it) => ({ ...it, ...calcLine(it, props.invoice.discount) })));
</script>

<template>
  <article class="paper" data-testid="invoice-paper">
    <div v-if="status === 'paid'" class="stamp paid">TO'LANGAN</div>
    <div v-else-if="status === 'cancelled'" class="stamp cancelled">BEKOR QILINGAN</div>
    <div v-else-if="status === 'draft'" class="stamp draft">QORALAMA</div>

    <header class="paper-head">
      <div>
        <h1>HISOB-FAKTURA</h1>
        <p>№ <b>{{ invoice.number || '—' }}</b> · {{ formatDate(invoice.date) }}</p>
      </div>
      <div class="paper-due">To'lov muddati<br /><b>{{ formatDate(invoice.due) }}</b></div>
    </header>

    <section class="parties">
      <div>
        <small>Yetkazib beruvchi</small>
        <b>{{ seller.name }}</b>
        <span>STIR: {{ seller.inn }}</span>
        <span>{{ seller.address }}</span>
        <span>H/r: {{ seller.account }}, {{ seller.bank }}, MFO {{ seller.mfo }}</span>
      </div>
      <div>
        <small>Xaridor</small>
        <b>{{ invoice.client?.name || '—' }}</b>
        <span v-if="invoice.client?.inn">STIR: {{ invoice.client.inn }}</span>
        <span v-if="invoice.client?.address">{{ invoice.client.address }}</span>
      </div>
    </section>

    <div class="lines-wrap">
      <table class="lines">
      <thead>
        <tr>
          <th>#</th><th>Nomi</th><th class="num">Soni</th><th class="num">Narxi</th>
          <th class="num">Summa</th><th class="num">QQS</th><th class="num">Jami</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(l, i) in lines" :key="i">
          <td>{{ i + 1 }}</td>
          <td>{{ l.name || '—' }}</td>
          <td class="num">{{ l.qty }} <small class="muted">{{ l.unit }}</small></td>
          <td class="num">{{ formatNumber(l.price) }}</td>
          <td class="num">{{ formatNumber(l.net) }}</td>
          <td class="num">
            <template v-if="l.vatRate">{{ formatNumber(l.vat) }}<small class="rate">{{ l.vatRate }}%</small></template>
            <small v-else class="muted">QQSsiz</small>
          </td>
          <td class="num">{{ formatNumber(l.total) }}</td>
        </tr>
      </tbody>
      </table>
    </div>

    <dl class="totals">
      <dt>Oraliq summa</dt><dd>{{ money(totals.subtotal) }}</dd>
      <template v-if="invoice.discount">
        <dt>Chegirma {{ invoice.discount }}%</dt><dd>−{{ money(totals.discount) }}</dd>
      </template>
      <template v-for="(v, rate) in totals.vatByRate" :key="rate">
        <dt>QQS {{ rate }}%</dt><dd>{{ money(v) }}</dd>
      </template>
      <dt class="grand">Jami to'lov</dt><dd class="grand" data-testid="paper-total">{{ money(totals.total) }}</dd>
    </dl>

    <p class="words">Summa so'z bilan: <i>{{ amountInWords(totals.total) }} so'm</i></p>
    <p v-if="invoice.note" class="note">Izoh: {{ invoice.note }}</p>

    <footer class="signs">
      <div>Rahbar: ____________ {{ seller.director }}</div>
      <div>Qabul qildi: ____________</div>
    </footer>
  </article>
</template>
