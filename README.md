# 🧾 InvoiceCRM — hisob-faktura va debitorlik qarzi moduli

[![CI & Deploy](https://github.com/Abduaziz2004/crm-vue-invoices/actions/workflows/ci.yml/badge.svg)](https://github.com/Abduaziz2004/crm-vue-invoices/actions/workflows/ci.yml)
![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883?logo=vue.js&logoColor=white)
![Pinia](https://img.shields.io/badge/Pinia-2-ffd859)
![Tests](https://img.shields.io/badge/tests-47%20unit%20%C2%B7%2013%20e2e-success)
![License](https://img.shields.io/badge/license-MIT-blue)

**🔗 Jonli demo: https://abduaziz2004.github.io/crm-vue-invoices/**

CRM tizimining moliya qismi. U hisob-faktura yozadi, qisman to'lovlarni qabul qiladi va kim qancha qarzligini hamda qarz necha kundan beri to'lanmayotganini ko'rsatadi. QQS 12% bo'yicha butun so'mda aniq hisoblanadi, summa so'z bilan yoziladi va blank PDF qilib chop etiladi.

> An invoicing & accounts-receivable module for a CRM. Built with Vue 3, Pinia and Vue Router. Features: partial payments, customer directory, AR aging, DSO, a revenue chart, per-line VAT with exact integer rounding, amount-in-words (Uzbek), print-to-PDF, CSV and JSON backups. Tested with 47 Vitest unit tests and 13 Playwright e2e tests (desktop and mobile).

![Dashboard](docs/dashboard.png)

## ✨ Imkoniyatlar

| | |
|---|---|
| 📊 **Moliyaviy dashboard** | Ko'rsatkichlar: undirilishi kerak, muddati o'tgan, shu oy tushumi, o'rtacha undirish muddati (DSO).<br>6 oylik "yozildi / tushdi" grafigi, sof SVG, kutubxonasiz. |
| ⏳ **Debitorlik qarzi yoshi** | Qarz muddatidan necha kun o'tganiga qarab guruhlanadi: 1–30, 31–60, 61–90, 90+ kun. Eng katta qarzdorlar ro'yxati alohida chiqadi. |
| 💳 **Qisman to'lovlar** | To'lovlar istalgan qismlarda qabul qilinadi: Bank, Naqd, Click, Payme yoki Karta. Qoldiq va status avtomatik hisoblanadi.<br>Ortiqcha, kelajakdagi va qoralamaga qilingan to'lov rad etiladi. |
| 🧮 **Aniq hisob** | QQS har bir qator uchun alohida (12% yoki QQSsiz). Chegirma qo'llanadi, keyin QQS. Har bosqich butun so'mga yaxlitlanadi, shuning uchun jami har doim qatorlar yig'indisiga teng. |
| 📝 **Muharrir + jonli blank** | Yozayotganingizda blank o'ngda shakllanadi. Mijozni tanlasangiz STIR va manzil avtomatik to'ladi.<br>Har bir maydon ostida aniq xato xabari chiqadi. |
| 🔄 **Hujjat hayot sikli** | Qoralama → Yuborilgan → Qisman to'langan / Muddati o'tgan → To'langan yoki Bekor qilingan.<br>Har bir amal hisob tarixiga (audit jurnali) yoziladi. |
| 👥 **Mijozlar bazasi** | Har bir mijoz bo'yicha jami hisob, qarz va muddati o'tgan summa ko'rinadi. STIR takrorlanishiga yo'l qo'yilmaydi. |
| 🔎 **Ro'yxat** | Qidiruv, status bo'yicha filtr (soni bilan), mijoz filtri, saralash va sahifalash bor. Filtrlar URL'da saqlanadi, shuning uchun havolani ulashish mumkin. |
| 📤 **Eksport** | CSV Excel uchun tayyor: BOM, `;` ajratgich va formula-injection himoyasi.<br>To'liq ma'lumotni JSON zaxira nusxa sifatida eksport qilish va tiklash mumkin. |
| 🖨 **PDF** | A4 blankda yetkazib beruvchi rekvizitlari, imzo joylari, summa so'z bilan va "TO'LANGAN" muhri bor. |
| 📱 **Mobil** | Barcha sahifalar telefonda ham ishlaydi. Gorizontal scroll yo'qligi e2e test bilan tekshiriladi. |

<table><tr>
<td><img src="docs/editor.png" alt="Muharrir"></td>
<td><img src="docs/payment.png" alt="To'lov qabul qilish"></td>
</tr><tr>
<td><img src="docs/invoices.png" alt="Ro'yxat"></td>
<td align="center"><img src="docs/mobile.png" alt="Mobil" width="260"></td>
</tr></table>

## 🏗 Arxitektura

```mermaid
flowchart LR
  subgraph UI["Vue 3 komponentlar"]
    V[views/*<br/>Dashboard · Ro'yxat · Muharrir<br/>Detal · Mijozlar · Sozlamalar]
    C[components/*<br/>InvoicePaper · BarChart<br/>PaymentDialog]
  end
  S[(Pinia store<br/>stores/billing.js)]
  D[domain/*<br/>sof funksiyalar:<br/>hisob · status · hisobotlar · CSV]
  R[storage/repository.js<br/>sxema versiyasi · migratsiya]
  LS[(localStorage)]
  API[(REST API<br/>keyingi bosqich)]

  V --> S
  C --> D
  S --> D
  S --> R
  R --> LS
  R -. faqat shu fayl almashtiriladi .-> API
```

| Qatlam | Vazifasi | Nega shunday |
|---|---|---|
| `domain/` | Summalar, status, validatsiya, aging, DSO, CSV | Vue va brauzerga bog'liq emas: ~100% test bilan qoplangan, backend'ga ko'chirish oson |
| `stores/billing.js` | Holat va amallar: to'lov, yuborish, bekor qilish, nusxa, import | Biznes qoidalarni domain'dan chaqiradi, har bir amalni audit jurnaliga yozadi |
| `storage/` | Saqlash, v1 → v2 migratsiya, buzilgan ma'lumotdan tiklanish | Backend paydo bo'lganda faqat shu qatlam almashtiriladi |
| `views/`, `components/` | Interfeys | Og'ir sahifalar alohida yuklanadi (lazy chunk), dastlabki yuklama ≈ 55 KB gzip |

**Muhim muhandislik qarorlari**

- **Pul faqat butun so'mda.** `0.1 + 0.2 ≠ 0.3`, shuning uchun har bir qator yaxlitlanadi va butun sonlar qo'shiladi. Testda `qty × 333 333` holati alohida tekshiriladi.
- **Status saqlanmaydi, hisoblanadi.** `paid`, `partial` va `overdue` to'lovlar va sanadan kelib chiqadi. To'lov bekor qilinsa, status o'zi to'g'rilanadi.
- **Mahalliy sana.** `toISOString()` UTC sanani beradi. Toshkentda soat 00:00–05:00 oralig'ida u kechagi kunni qaytarib, statusni xato qilardi. Endi sana mahalliy vaqtda olinadi va bu test bilan tekshirilgan.
- **Raqamlash** `max + 1` bo'yicha (v1'dagi `length + 1` emas). Hisob o'chirilsa ham raqamlar takrorlanmaydi.
- **Hujjat himoyasi.** Yuborilgan hisobni o'chirib bo'lmaydi, faqat bekor qilinadi. Bekor qilish uchun avval to'lovlarni qaytarish kerak. Tahrirlashda jami to'langan summadan kam bo'lolmaydi.

## 🔁 v1 → v2

| v1 muammosi | v2 yechimi |
|---|---|
| Float hisob: yaxlitlash farqlari | Qator bo'yicha butun so'm, qatorlar QQS stavkasi bilan |
| "To'landi" faqat belgi edi | To'lovlar tarixi va qisman to'lov; qoldiq hisoblanadi |
| `list.length + 1` raqamlari takrorlanardi | Yil va prefiks bo'yicha `max + 1` |
| UTC sana tufayli noto'g'ri "overdue" | Mahalliy sana, `daysBetween` DST'ga chidamli |
| Mijoz — oddiy matn | Mijozlar bazasi, STIR bo'yicha bog'lash |
| Hisobot yo'q | Aging, DSO, oylik grafik, qarzdorlar |
| Test yo'q | 47 unit + 13 e2e, CI va avtomatik deploy |

Eski ma'lumotlar yo'qolmaydi: v1 formatidagi localStorage avtomatik migratsiya qilinadi, eski `#/invoice/3` havolalari ham ishlaydi.

## 🚀 Ishga tushirish

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # dist/ — istalgan statik hostingga
```

## 🧪 Testlar

```bash
npm test             # Vitest: domain, store, komponentlar
npm run test:coverage
npm run test:e2e     # Playwright: production build'ga qarshi
npm run lint
```

| To'plam | Soni | Nimani tekshiradi |
|---|---|---|
| `tests/unit/domain.test.js` | 22 | Summani so'z bilan yozish, yaxlitlash, sana chegaralari (kabisa yili, yil almashishi), status, validatsiya, aging, DSO, CSV injection |
| `tests/unit/store.test.js` | 17 | v1 migratsiya, buzilgan ma'lumotdan tiklanish, to'lov sikli, bekor qilish qoidalari, zaxira, yarim tunda status o'zgarishi |
| `tests/unit/components.test.js` | 8 | Blank, grafik, muharrir validatsiyasi, URL filtrlari, to'lov oynasi |
| `e2e/*.spec.js` | 13 | Hisob yaratishdan to'liq to'lovgacha, qoralama → yuborish → nusxa, CSV/JSON yuklab olish, chop etish rejimi, 6 sahifada mobil layout |

Coverage: `domain/`, `stores/` va `storage/` qatlamlari 100% qator bilan qoplangan. Sahifalar e2e testlar bilan tekshiriladi.

## 📁 Tuzilma

```
src/
 ├─ domain/          # sof biznes mantiq
 │   ├─ money.js     #   formatlash, summani so'z bilan yozish
 │   ├─ dates.js     #   mahalliy sana, addDays, daysBetween
 │   ├─ invoice.js   #   hisob, status, validatsiya, raqamlash
 │   ├─ reports.js   #   aging, oylik tushum, DSO, KPI
 │   └─ csv.js       #   Excel uchun xavfsiz CSV
 ├─ storage/         # repository (versiya, migratsiya) + demo ma'lumot
 ├─ stores/          # Pinia
 ├─ components/      # InvoicePaper, BarChart, PaymentDialog, ...
 ├─ views/           # 6 ta sahifa
 └─ router.js
tests/unit/          # Vitest
e2e/                 # Playwright
```

## 💼 Buyurtmachilar uchun

Bu modul xizmat ko'rsatuvchi har qanday biznesga mos: IT-kompaniya, o'quv markazi, klinika, ulgurji savdo yoki ijara. Tizim quyidagi savollarga javob beradi:

- **Kim qancha qarz?** Mijozlar bo'yicha qarz va muddati o'tgan summa bitta ekranda ko'rinadi.
- **Pul qachon tushadi?** O'rtacha undirish muddati va 7 kun ichida to'lanishi kerak bo'lgan hisoblar ko'rsatiladi.
- **Buxgalteriya uchun:** QQS bo'yicha aniq hisob, Excel'ga eksport va PDF blank tayyor.

**Sizning biznesingizga moslab qo'shish mumkin:**

- 🧾 **Elektron hisob-faktura:** Didox yoki Faktura.uz orqali yuborish va imzolash
- 💳 **Onlayn to'lov:** Click/Payme havolasi yoki QR kod. To'lov kelganda hisob avtomatik "to'landi" bo'ladi (webhook)
- 📨 **Eslatmalar:** muddat yaqinlashganda yoki o'tganda Telegram, SMS yoki email orqali
- 🔁 **Takroriy hisoblar:** obuna va ijara uchun har oy avtomatik
- 🏦 **1C bilan sinxronlash**, ko'p valyuta (USD/UZS kursi) va bir nechta kompaniya
- 🔐 **Backend:** foydalanuvchilar va rollar (buxgalter, menejer, rahbar), server bazasi

Ma'lumotlar qatlami alohida ajratilgan (`storage/repository.js`), shuning uchun interfeysni qayta yozmasdan backend'ga ulash mumkin.

---

MIT License · Muallif: [Abduaziz Tojiboyev](https://github.com/Abduaziz2004)
