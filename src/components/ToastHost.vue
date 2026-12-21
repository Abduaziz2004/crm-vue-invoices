<script setup>
import { toasts } from '../composables/toast.js';
</script>

<template>
  <!-- aria-live: ekran o'quvchi dasturlar xabarni ovoz bilan o'qiydi -->
  <div class="toasts no-print" aria-live="polite">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" :class="['toast', t.type]" role="status">{{ t.text }}</div>
    </TransitionGroup>
  </div>
</template>
