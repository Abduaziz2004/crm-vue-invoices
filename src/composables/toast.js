// Oddiy global bildirishnomalar (toast). Kutubxonasiz: bitta reactive massiv.
import { reactive } from 'vue';

export const toasts = reactive([]);
let seq = 0;

/** toast('Saqlandi') yoki toast(err.message, 'error') */
export function toast(text, type = 'success', ms = 3500) {
  const id = ++seq;
  toasts.push({ id, text, type });
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id);
    if (i >= 0) toasts.splice(i, 1);
  }, ms);
}

/** Store amalini bajarib, xatoni toast sifatida ko'rsatish */
export function attempt(fn, okText) {
  try {
    const res = fn();
    if (okText) toast(okText);
    return res;
  } catch (err) {
    toast(err.message, 'error');
    return undefined;
  }
}

/** Faylni brauzerda yuklab berish (CSV, JSON zaxira) */
export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
