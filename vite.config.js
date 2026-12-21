// Vite + Vitest sozlamalari.
// base: './' — ilova istalgan papkada (masalan, GitHub Pages /crm-vue-invoices/) ishlaydi.
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  base: './',
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,vue}'],
      exclude: ['src/main.js'],
      reporter: ['text-summary', 'text'],
    },
  },
});
