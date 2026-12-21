<script setup>
// =============================================================
// Sozlamalar: kompaniya rekvizitlari (blankda chiqadi), raqam prefiksi,
// standart QQS va to'lov muddati, JSON zaxira nusxa (eksport/import).
// =============================================================
import { ref } from 'vue';
import { useBilling } from '../stores/billing.js';
import { clone, VAT_RATES } from '../domain/invoice.js';
import { attempt, download, toast } from '../composables/toast.js';

const store = useBilling();
const form = ref(clone(store.settings));

function save() {
  if (!/^\d{9}$/.test(form.value.seller.inn)) return toast('Kompaniya STIR 9 ta raqam bo\'lishi kerak', 'error');
  if (!/^[A-Z0-9]{1,6}$/.test(form.value.prefix)) return toast('Prefiks: 1–6 ta lotin bosh harf yoki raqam', 'error');
  store.updateSettings(form.value);
  toast('Sozlamalar saqlandi');
}

const exportJson = () => download(`invoices-backup-${store.today}.json`, store.exportBackup(), 'application/json');

async function importJson(e) {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  if (!confirm("Joriy ma'lumotlar fayldagi bilan almashtiriladi. Davom etasizmi?")) return;
  const text = await file.text();
  if (attempt(() => (store.importBackup(text), true), "Ma'lumotlar tiklandi")) form.value = clone(store.settings);
}

function reset() {
  if (confirm("Barcha ma'lumotlar o'chib, demo ma'lumotlar yuklanadi. Davom etasizmi?")) {
    store.resetDemo();
    form.value = clone(store.settings);
    toast('Demo ma\'lumotlar yuklandi');
  }
}
</script>

<template>
  <div class="page narrow">
    <header class="page-head"><h1>Sozlamalar</h1></header>

    <form class="card" @submit.prevent="save">
      <h2>Kompaniya rekvizitlari</h2>
      <p class="muted">Hisob-faktura blankida "Yetkazib beruvchi" sifatida chiqadi.</p>
      <label>Nomi <input v-model="form.seller.name" required /></label>
      <div class="row">
        <label>STIR <input v-model.trim="form.seller.inn" maxlength="9" inputmode="numeric" /></label>
        <label>Rahbar <input v-model="form.seller.director" /></label>
      </div>
      <label>Manzil <input v-model="form.seller.address" /></label>
      <div class="row">
        <label class="grow">Bank <input v-model="form.seller.bank" /></label>
        <label>MFO <input v-model="form.seller.mfo" maxlength="5" /></label>
      </div>
      <label>Hisob raqami <input v-model="form.seller.account" maxlength="20" /></label>

      <h2>Hisob-faktura</h2>
      <div class="row">
        <label>Raqam prefiksi <input v-model.trim="form.prefix" maxlength="6" /></label>
        <label>Standart QQS
          <select v-model.number="form.defaultVat"><option v-for="r in VAT_RATES" :key="r" :value="r">{{ r }}%</option></select>
        </label>
        <label>To'lov muddati (kun) <input v-model.number="form.termDays" type="number" min="0" max="365" /></label>
      </div>
      <div class="form-actions"><span /><button class="btn primary">Saqlash</button></div>
    </form>

    <section class="card">
      <h2>Zaxira nusxa</h2>
      <p class="muted">Ma'lumotlar brauzerda (localStorage) saqlanadi. Boshqa kompyuterga ko'chirish yoki zaxira uchun JSON fayl yuklab oling.</p>
      <div class="head-actions">
        <button class="btn ghost" @click="exportJson">⬇ JSON yuklab olish</button>
        <label class="btn ghost file">⬆ JSON'dan tiklash<input type="file" accept="application/json,.json" hidden @change="importJson" /></label>
        <span class="grow" />
        <button class="btn danger" @click="reset">Demo ma'lumotlarni tiklash</button>
      </div>
    </section>
  </div>
</template>
