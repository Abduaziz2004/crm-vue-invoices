// Marshrutlar. Hash rejim — GitHub Pages kabi statik hostingda server
// sozlamasiz ishlaydi. Og'ir sahifalar "lazy" yuklanadi (alohida chunk).
import { createRouter, createWebHashHistory } from 'vue-router';
import DashboardView from './views/DashboardView.vue';

export const routes = [
  { path: '/', component: DashboardView, meta: { title: 'Dashboard' } },
  { path: '/invoices', component: () => import('./views/InvoiceList.vue'), meta: { title: 'Hisob-fakturalar' } },
  { path: '/invoices/new', component: () => import('./views/InvoiceEditor.vue'), meta: { title: 'Yangi hisob-faktura' } },
  { path: '/invoices/:id(\\d+)', component: () => import('./views/InvoiceDetail.vue'), props: true, meta: { title: 'Hisob-faktura' } },
  { path: '/invoices/:id(\\d+)/edit', component: () => import('./views/InvoiceEditor.vue'), props: true, meta: { title: 'Tahrirlash' } },
  { path: '/clients', component: () => import('./views/ClientsView.vue'), meta: { title: 'Mijozlar' } },
  { path: '/settings', component: () => import('./views/SettingsView.vue'), meta: { title: 'Sozlamalar' } },
  // v1 havolalari (#/invoice/3) buzilmasin
  { path: '/invoice/new', redirect: '/invoices/new' },
  { path: '/invoice/:id', redirect: (to) => `/invoices/${to.params.id}` },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

export function createAppRouter(history = createWebHashHistory()) {
  const router = createRouter({ history, routes, scrollBehavior: () => ({ top: 0 }) });
  router.afterEach((to) => {
    document.title = `${to.meta.title ?? 'InvoiceCRM'} · InvoiceCRM`;
  });
  return router;
}
