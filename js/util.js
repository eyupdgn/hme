// Ortak yardımcılar
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function fmt(n) { return Math.round(n || 0).toLocaleString("tr-TR"); }

const RENKLER = ["#fe2c55", "#25f4ee", "#ffb703", "#8b5cf6", "#22c55e", "#f97316", "#ec4899", "#06b6d4", "#eab308", "#a3e635"];
export function renk(seed) {
  let h = 0; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return RENKLER[h % RENKLER.length];
}
export function bas(ad) {
  const p = String(ad || "?").trim().split(/\s+/);
  return ((p[0]?.[0] || "?") + (p[1]?.[0] || "")).toLocaleUpperCase("tr-TR");
}
export function avatar(ad, uid, cls = "") {
  return `<span class="av ${cls}" style="--c:${renk(uid || ad)}">${esc(bas(ad))}</span>`;
}

// Doğru cevaplarda gönderilen sanal hediyeler (kazanca göre büyür)
export const HEDIYELER = [
  { ad: "Gül", ikon: "🌹", min: 0 },
  { ad: "Kalp", ikon: "💖", min: 120 },
  { ad: "Taç", ikon: "👑", min: 250 },
  { ad: "Aslan", ikon: "🦁", min: 450 },
  { ad: "Galaksi", ikon: "🌌", min: 800 },
];
export function hediyeSec(kazanc) {
  let h = HEDIYELER[0];
  for (const x of HEDIYELER) if (kazanc >= x.min) h = x;
  return h;
}

export const TEPKILER = ["❤️", "🔥", "😂", "👏", "😮"];
export const MESAJLAR = ["Hadi başlayalım!", "Kolaydı 😎", "Zordu 😵", "Ben bilirim!", "Selam herkese 👋", "Kırmızı takım! 🔴", "Mavi takım! 🔵"];

export function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

export function odaKoduUret() { return String(Math.floor(1000 + Math.random() * 9000)); }

export function temizAd(s) {
  return String(s || "").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 16);
}

// Sayıyı yumuşakça değiştiren animasyon
export function sayac(el, hedef, ms = 900) {
  const bas = Number(el.dataset.v || 0);
  el.dataset.v = hedef;
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(bas + (hedef - bas) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Şifre özeti (cyrb53). Şifre kodun içinde düz metin olarak durmasın diye
// yalnızca özeti saklanır. Yeni şifrenin özetini almak için host sayfasında
// tarayıcı konsoluna:  sifreOzeti("yenisifre")  yazın.
export function sifreOzeti(str, seed = 7) {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0, ch; i < str.length; i++) {
    ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
