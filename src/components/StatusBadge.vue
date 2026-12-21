<script setup>
// Rangli status belgisi — ro'yxat, detal va mijoz sahifalarida bir xil
import { STATUS_LABELS } from '../domain/invoice.js';

defineProps({ status: { type: String, required: true } });
</script>

<template>
  <span :class="['badge', status]" :data-status="status">{{ STATUS_LABELS[status] }}</span>
</template>
