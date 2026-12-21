<template>
  <div class="app">
    <header class="nav no-print">
      <RouterLink to="/" class="brand">🧾 InvoiceCRM</RouterLink>
      <RouterLink to="/invoice/new" class="btn primary">+ Yangi hisob-faktura</RouterLink>
    </header>
    <main>
      <!-- Sahifalar orasida silliq o'tish animatsiyasi -->
      <RouterView v-slot="{ Component }">
        <Transition name="fade" mode="out-in">
          <component :is="Component" :key="$route.fullPath" />
        </Transition>
      </RouterView>
    </main>
  </div>
</template>
