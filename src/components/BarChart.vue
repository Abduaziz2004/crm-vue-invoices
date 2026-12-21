<script setup>
// =============================================================
// Oylik "hisob yozildi / pul tushdi" grafigi — kutubxonasiz, sof SVG.
// Chart.js (~200 KB) o'rniga 60 qator kod: bundle kichik qoladi.
// viewBox tufayli grafik konteyner kengligiga moslashadi.
// =============================================================
import { computed } from 'vue';
import { monthLabel } from '../domain/dates.js';
import { compactMoney, money } from '../domain/money.js';

const props = defineProps({
  /** [{ month: '2026-12', invoiced, collected }] */
  data: { type: Array, required: true },
});

const W = 560;
const H = 220;
const PAD = { top: 16, right: 8, bottom: 28, left: 52 };
const innerW = W - PAD.left - PAD.right;
const innerH = H - PAD.top - PAD.bottom;

/** O'qning "chiroyli" maksimal qiymati: 1, 2, 5 × 10^n ga yaxlitlanadi */
const maxY = computed(() => {
  const raw = Math.max(1, ...props.data.flatMap((d) => [d.invoiced, d.collected]));
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= raw);
});
const ticks = computed(() => [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxY.value));
const y = (v) => PAD.top + innerH - (v / maxY.value) * innerH;
const slot = computed(() => innerW / props.data.length);
const barW = computed(() => Math.min(22, slot.value / 3));
</script>

<template>
  <figure class="chart">
    <svg :viewBox="`0 0 ${W} ${H}`" role="img" aria-label="Oylik hisob va tushum grafigi">
      <g v-for="t in ticks" :key="t">
        <line :x1="PAD.left" :x2="W - PAD.right" :y1="y(t)" :y2="y(t)" class="grid" />
        <text :x="PAD.left - 8" :y="y(t) + 4" text-anchor="end" class="axis">{{ compactMoney(t) }}</text>
      </g>
      <g v-for="(d, i) in data" :key="d.month">
        <rect
          class="bar invoiced" :x="PAD.left + i * slot + slot / 2 - barW - 2" :y="y(d.invoiced)"
          :width="barW" :height="Math.max(0, y(0) - y(d.invoiced))" rx="4"
        ><title>{{ monthLabel(d.month) }}: hisob yozildi {{ money(d.invoiced) }}</title></rect>
        <rect
          class="bar collected" :x="PAD.left + i * slot + slot / 2 + 2" :y="y(d.collected)"
          :width="barW" :height="Math.max(0, y(0) - y(d.collected))" rx="4"
        ><title>{{ monthLabel(d.month) }}: tushum {{ money(d.collected) }}</title></rect>
        <text :x="PAD.left + i * slot + slot / 2" :y="H - 8" text-anchor="middle" class="axis">{{ monthLabel(d.month) }}</text>
      </g>
    </svg>
    <figcaption class="legend">
      <span><i class="dot invoiced" /> Hisob yozildi</span>
      <span><i class="dot collected" /> Pul tushdi</span>
    </figcaption>
  </figure>
</template>
