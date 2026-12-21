// Ilovani yig'ish: Pinia (holat) + Router (sahifalar)
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHashHistory } from 'vue-router';
import App from './App.vue';
import InvoiceList from './views/InvoiceList.vue';
import InvoiceEditor from './views/InvoiceEditor.vue';
import './style.css';

const router = createRouter({
  // Hash rejim — GitHub Pages kabi statik hostingda ham ishlaydi
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: InvoiceList },
    { path: '/invoice/new', component: InvoiceEditor },
    { path: '/invoice/:id', component: InvoiceEditor, props: true },
  ],
});

createApp(App).use(createPinia()).use(router).mount('#app');
