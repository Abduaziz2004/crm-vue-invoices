<script setup>
// Ilova qobig'i: yon menyu, sahifa almashish animatsiyasi, toastlar.
import { onBeforeUnmount, onMounted } from 'vue';
import { useBilling } from './stores/billing.js';
import ToastHost from './components/ToastHost.vue';

const store = useBilling();

// Har daqiqada "bugun"ni yangilaymiz: tab ochiq qolsa ham muddati o'tganlar to'g'ri hisoblanadi
let timer;
onMounted(() => (timer = setInterval(store.tick, 60_000)));
onBeforeUnmount(() => clearInterval(timer));

const NAV = [
  { to: '/', label: 'Dashboard', icon: '📊' },
  { to: '/invoices', label: 'Hisob-fakturalar', icon: '🧾' },
  { to: '/clients', label: 'Mijozlar', icon: '👥' },
  { to: '/settings', label: 'Sozlamalar', icon: '⚙️' },
];
</script>

<template>
  <div class="shell">
    <aside class="sidebar no-print">
      <RouterLink to="/" class="brand">🧾 <span>InvoiceCRM</span></RouterLink>
      <nav aria-label="Asosiy menyu">
        <RouterLink
          v-for="n in NAV" :key="n.to" :to="n.to"
          :class="{ active: n.to === '/' ? $route.path === '/' : $route.path.startsWith(n.to) }"
        >
          <span aria-hidden="true">{{ n.icon }}</span> <span>{{ n.label }}</span>
          <em v-if="n.to === '/invoices' && store.kpi.overdueCount" class="pill" :title="`${store.kpi.overdueCount} ta muddati o'tgan`">{{ store.kpi.overdueCount }}</em>
        </RouterLink>
      </nav>
      <p class="sidebar-foot">Vue 3 · Pinia · Vite</p>
    </aside>

    <main>
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" :key="$route.path" />
        </Transition>
      </RouterView>
    </main>
    <ToastHost />
  </div>
</template>
