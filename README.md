# 🧾 CRM Invoices — Vue 3 hisob-faktura moduli

CRM tizimi uchun **hisob-faktura (invoice) moduli**: hisob yaratish, QQS va chegirmani avtomatik hisoblash, summani so'z bilan yozish, PDF qilib chop etish va to'lov holatini kuzatish.

> Invoice module for a CRM built with Vue 3 (Composition API), Pinia and Vue Router: live preview, 12% VAT, discounts, amount-in-words (Uzbek), overdue detection and print-to-PDF.

## ✨ Imkoniyatlar
- 📝 **Muharrir + jonli ko'rinish** — yozayotganingizda hisob-faktura o'ngda shakllanadi
- 🧮 **Avtomatik hisob** — oraliq summa, chegirma %, **QQS 12%**, jami
- 🔤 **Summa so'z bilan** — `1 250 000` → *bir million ikki yuz ellik ming so'm*
- ⏰ **Muddati o'tganlarni aniqlash** — avtomatik "overdue" status
- 📊 Statistika: to'langan / kutilmoqda / muddati o'tgan
- 🖨 **PDF** — brauzer orqali chop etish (faqat hisob-faktura qog'ozi chiqadi)
- 💾 localStorage, Pinia store, Vue Router, animatsiyalar

## 🚀 Ishga tushirish
```bash
npm install
npm run dev
```

## 📁 Tuzilma
```
src/
 ├─ stores/invoices.js     # Pinia: holat, getters (overdue, stats), actions
 ├─ utils/money.js         # formatlash va sonni so'z bilan yozish
 ├─ views/InvoiceList.vue  # ro'yxat va filtr
 └─ views/InvoiceEditor.vue# muharrir + preview
```

## 💼 Buyurtmachi uchun
Modul Didox / Faktura.uz elektron hisob-faktura tizimlari, Click/Payme to'lov havolalari va 1C bilan integratsiya qilinishi mumkin.

MIT License
