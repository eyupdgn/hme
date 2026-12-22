// ============================================================
//  SUNUCU (projeksiyon) EKRANI
//  Oyunun tek yöneticisi burasıdır: soruları yayınlar, cevapları
//  toplar, jetonları/komisyonu hesaplar ve sonuçları yazar.
// ============================================================
import { connect, DEMO, TS } from "./db.js";
import { OYUN } from "./config.js";
import { SORULAR, TUR_ETIKET } from "./questions.js";
import { ESLESME } from "./gercek.js";
import { $, $$, esc, fmt, avatar, renk, hediyeSec, HEDIYELER, sleep, odaKoduUret, sayac, sifreOzeti } from "./util.js";
window.sifreOzeti = sifreOzeti; // konsoldan yeni şifre özeti almak için
import { ses, sesAcik, sesHazirla } from "./sound.js";
import qrcode from "./vendor/qrcode.mjs";

const SEKIL = ["▲", "◆", "●", "■"];
const BOT_ADLARI = ["Ayşe", "Mehmet", "Zeynep", "Can", "Elif", "Burak", "Ece", "Emre", "Selin", "Kaan", "Deniz", "Yusuf", "İrem", "Mert", "Defne", "Arda", "Nehir", "Ömer", "Duru", "Efe"];

let db, kod, base;
const S = {
  durum: { asama: "lobi" },
  oyuncular: {},
  cevaplar: {},
  takim: { kirmizi: 0, mavi: 0 },
  platform: { kesinti: 0, kayip: 0, yukleme: 0, yuklemeSayisi: 0 },
  aciklandi: new Set(),
  islenenIstek: new Set(),
  acilis: Date.now(),
};
let cevapDinle = null;
let sahne = null;
let oto = true; // otomatik akış açık mı (cevap → sıralama → sonraki soru)

// ------------------------------------------------------------
// Açılış
// ------------------------------------------------------------
// Şifre ekranı: doğru şifre girilene kadar panel açılmaz.
// (Tarayıcı sekmesi kapanana kadar tekrar sorulmaz.)
function kilit() {
  if (DEMO) document.body.insertAdjacentHTML("beforeend", '<div class="demo-badge">🧪 DEMO MODU · Firebase kullanılmıyor</div>');
  if (sessionStorage.getItem("hme-yetki") === OYUN.yoneticiSifreOzeti) { $("#lockForm").remove(); return boot(); }
  $("#bootMsg").textContent = "Bu ekran yalnızca yayını yönetenler içindir.";
  const f = $("#lockForm");
  f.classList.remove("hidden");
  setTimeout(() => $("#pwIn").focus(), 100);
  f.onsubmit = (e) => {
    e.preventDefault();
    if (sifreOzeti($("#pwIn").value.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, "")) === OYUN.yoneticiSifreOzeti) {
      sessionStorage.setItem("hme-yetki", OYUN.yoneticiSifreOzeti);
      f.remove(); // giriş sonrası şifre kutusu sayfada kalmasın
      boot();
    } else {
      $("#pwErr").textContent = "Şifre yanlış";
      $("#pwIn").value = "";
      f.classList.remove("shake"); void f.offsetWidth; f.classList.add("shake");
    }
  };
}

async function boot() {
  $("#bootMsg").textContent = "Bağlanılıyor…";
  $("#bootActions").classList.remove("hidden");
  try {
    db = await connect();
  } catch (e) {
    console.error(e);
    $("#bootMsg").innerHTML = "Firebase’e bağlanılamadı. İnternet bağlantısını ve README’deki kurulumu kontrol edin.<br><small>" + esc(e.message) + "</small>";
    return;
  }
  $("#bootMsg").textContent = "Projeksiyona yansıtın ve yeni bir yayın başlatın.";
  $("#newRoomBtn").disabled = false;
  $("#newRoomBtn").onclick = () => { sesHazirla(); yeniOda(); };

  const eski = localStorage.getItem("hme-host-oda" + (DEMO ? "-demo" : ""));
  if (eski) {
    const meta = await db.get(`odalar/${eski}/meta`).catch(() => null);
    const durum = await db.get(`odalar/${eski}/durum`).catch(() => null);
    if (meta && meta.host === db.uid && durum && durum.asama !== "platform" && durum.asama !== "gercek") {
      const b = $("#resumeBtn");
      b.classList.remove("hidden");
      b.textContent = `↩ ${eski} kodlu yayına devam et`;
      b.onclick = () => { sesHazirla(); odayaGir(eski); };
    }
  }
}

async function yeniOda() {
  $("#newRoomBtn").disabled = true;
  let k;
  for (let i = 0; i < 10; i++) {
    k = odaKoduUret();
    const var_ = await db.get(`odalar/${k}/meta`);
    if (!var_ || Date.now() - (var_.olusturma || 0) > 6 * 3600e3) break;
  }
  await db.set(`odalar/${k}`, {
    meta: { host: db.uid, olusturma: TS, soruSayisi: SORULAR.length, baslik: OYUN.yayinBasligi },
    durum: { asama: "lobi" },
    takim: { kirmizi: 0, mavi: 0 },
    platform: { kesinti: 0, kayip: 0, yukleme: 0, yuklemeSayisi: 0 },
  });
  localStorage.setItem("hme-host-oda" + (DEMO ? "-demo" : ""), k);
  odayaGir(k);
}

async function odayaGir(k) {
  kod = k;
  base = `odalar/${kod}`;
  $("#boot").classList.add("hidden");
  $("#app").classList.remove("hidden");
  $("#chName").textContent = OYUN.kanalAdi;
  $("#topCode").textContent = kod;
  $("#bigCode").textContent = kod;
  qrCiz();

  const oda = await db.get(base);
  S.durum = oda.durum || { asama: "lobi" };
  S.takim = oda.takim || S.takim;
  S.platform = { ...S.platform, ...(oda.platform || {}) };
  S.oyuncular = oda.oyuncular || {};
  (oda.sonuc && oda.sonuc.no != null) && S.aciklandi.add(oda.sonuc.no);

  db.onValue(`${base}/oyuncular`, oyuncuGuncelle);
  db.onChildAdded(`${base}/tepkiler`, tepkiGeldi);
  db.onChildAdded(`${base}/istekler`, istekGeldi);

  sohbet({ sys: true, text: `📡 Yayın açıldı · Oda kodu ${kod}` });
  pkCiz();
  if (S.durum.asama === "soru") cevaplariDinle(S.durum.soruNo);
  if (S.durum.asama === "cevap" && oda.sonuc) {
    // sayfa yenilendiyse cevap ekranını yeniden kur
    const q = SORULAR[oda.sonuc.no];
    soruCiz(oda.sonuc.no);
    $("#opts").classList.add("revealed");
    $$(".opt").forEach((el, i) => { el.classList.toggle("ok", i === q.dogru); $(".cnt", el).textContent = (oda.sonuc.dagilim?.[i] || 0) + " kişi"; });
    $("#qFoot").classList.add("hidden");
    $("#explain").innerHTML = `<b>✓ ${oda.sonuc.dogruSayisi}/${oda.sonuc.toplam} kişi doğru bildi.</b> ${esc(q.aciklama)}`;
    $("#explain").classList.remove("hidden");
  }
  ciz();
  setInterval(tik, 100);
}

function qrCiz() {
  const u = new URL("play.html", location.href);
  u.search = `?oda=${kod}` + (DEMO ? "&demo=1" : "");
  const qr = qrcode(0, "M");
  qr.addData(u.toString());
  qr.make();
  $("#qr").innerHTML = qr.createSvgTag(8, 0);
  $("#miniQr").innerHTML = qr.createSvgTag(4, 0);
  // Kısa adres: site kökü (ör. eyupdgn.github.io/hme) — öğrenci buraya girip kodu yazar
  const kisa = new URL("./", location.href).toString().replace(/^https?:\/\//, "").replace(/\/$/, "") + (DEMO ? "/?demo=1" : "");
  $("#joinUrl").innerHTML = `QR okutamıyorsan:<br><b>${esc(kisa)}</b><br>adresine gir, kodu yaz.`;
  $("#miniUrl").textContent = kisa;
  $("#miniCode").textContent = kod;
}

// ------------------------------------------------------------
// Durum ve sahne yönetimi
// ------------------------------------------------------------
function durumYaz(d) {
  S.durum = d;
  db.set(`${base}/durum`, d);
  ciz();
}

function sahneGoster(id) {
  if (sahne === id) return;
  sahne = id;
  if (id !== "sSoru") $("#gifts").innerHTML = "";
  // Küçük katılım kartı lobi dışında, oyun sürerken görünür
  $("#miniJoin").classList.toggle("hidden", !["sGeri", "sHazir", "sSoru", "sSira"].includes(id));
  $$(".scene").forEach((s) => s.classList.toggle("hidden", s.id !== id));
}

function ciz() {
  const d = S.durum;
  const n = d.soruNo ?? 0;
  const btn = $("#nextBtn");
  $("#qCounter").textContent = d.asama === "lobi" ? "Lobi" : `Soru ${Math.min(n + 1, SORULAR.length)}/${SORULAR.length}`;
  btn.disabled = false;
  $("#autoBtn").classList.toggle("hidden", !(d.asama === "cevap" || d.asama === "siralama"));
  switch (d.asama) {
    case "lobi": sahneGoster("sLobi"); btn.textContent = "▶ Yayını başlat"; lobiCiz(); break;
    case "geri": sahneGoster("sGeri"); btn.disabled = true; break;
    case "soru": btn.textContent = "Cevabı göster ⏭"; break; // sahne tik() içinde
    case "cevap": sahneGoster("sSoru"); btn.textContent = "Sıralama →"; break;
    case "siralama": sahneGoster("sSira"); btn.textContent = n + 1 >= SORULAR.length ? "🏁 Finale geç" : "Sonraki soru →"; siralamaCiz(); break;
    case "final": sahneGoster("sFinal"); btn.textContent = "Ama asıl kazanan… →"; finalCiz(); break;
    case "platform": sahneGoster("sPlatform"); btn.textContent = "Oyun = Gerçek hayat →"; platformCiz(); break;
    case "gercek": sahneGoster("sGercek"); btn.textContent = "🔁 Yeni yayın"; gercekCiz(); break;
  }
}

function ilerle() {
  const d = S.durum;
  switch (d.asama) {
    case "lobi": return baslat();
    case "soru": return d.baslangic <= db.now() && cevapAcikla();
    case "cevap": return durumYaz({ ...d, asama: "siralama", otoBitis: db.now() + OYUN.siralamaGosterim });
    case "siralama": return d.soruNo + 1 >= SORULAR.length ? durumYaz({ asama: "final", soruNo: d.soruNo }) : soruBaslat(d.soruNo + 1);
    case "final": return platformaGec();
    case "platform": return durumYaz({ ...d, asama: "gercek" });
    case "gercek":
      if (confirm("Yeni bir yayın başlatılsın mı? (Bu yayın sona erer)")) {
        localStorage.removeItem("hme-host-oda" + (DEMO ? "-demo" : ""));
        location.reload();
      }
  }
}

// ------------------------------------------------------------
// Oyuncular
// ------------------------------------------------------------
function oyuncuGuncelle(v) {
  const yeni = v || {};
  for (const uid in yeni) {
    if (!S.oyuncular[uid]) {
      sohbet({ uid, ad: yeni[uid].ad, text: "yayına katıldı 👋", sys: true });
      if (Date.now() - S.acilis > 1500) ses.katil();
    }
  }
  S.oyuncular = yeni;
  const online = cevrimiciler();
  $("#viewers").textContent = fmt(online.length);
  if (S.durum.asama === "lobi") lobiCiz();
  if (S.durum.asama === "soru") cevapSayaci();
}

function cevrimiciler() {
  return Object.entries(S.oyuncular).filter(([, p]) => p.cevrimici !== false);
}

function lobiCiz() {
  const list = cevrimiciler();
  $("#lobbyCount").textContent = list.length;
  $("#startBtn").disabled = list.length === 0;
  const g = $("#lobbyGrid");
  const mevcut = new Set($$(".chip", g).map((c) => c.dataset.uid));
  const simdi = new Set(list.map(([u]) => u));
  $$(".chip", g).forEach((c) => !simdi.has(c.dataset.uid) && c.remove());
  for (const [uid, p] of list) {
    if (mevcut.has(uid)) continue;
    g.insertAdjacentHTML("beforeend", `<span class="chip ${p.takim === "mavi" ? "blue" : "red"}" data-uid="${esc(uid)}">${avatar(p.ad, uid)}${esc(p.ad)}</span>`);
  }
}

async function botEkle(sayi = 10) {
  const upd = {};
  let r = Object.values(S.oyuncular).filter((p) => p.takim === "kirmizi").length;
  let m = Object.values(S.oyuncular).filter((p) => p.takim === "mavi").length;
  for (let i = 0; i < sayi; i++) {
    const uid = "bot_" + Math.random().toString(36).slice(2, 9);
    const ad = BOT_ADLARI[Math.floor(Math.random() * BOT_ADLARI.length)] + " " + Math.floor(Math.random() * 90 + 10);
    const takim = r <= m ? "kirmizi" : "mavi";
    takim === "kirmizi" ? r++ : m++;
    upd[uid] = { ad, takim, jeton: OYUN.baslangicJeton, yukleme: 0, harcanan: 0, platformPayi: 0, dogruSayisi: 0, katilma: Date.now(), cevrimici: true, bot: true };
  }
  await db.update(`${base}/oyuncular`, upd);
}

// ------------------------------------------------------------
// Oyun akışı
// ------------------------------------------------------------
async function baslat() {
  if (!cevrimiciler().length) return;
  durumYaz({ asama: "geri" });
  for (const n of [3, 2, 1]) {
    $("#cdNum").textContent = n;
    $("#cdNum").style.animation = "none"; void $("#cdNum").offsetWidth; $("#cdNum").style.animation = "";
    ses.geriSayim();
    await sleep(1000);
  }
  ses.basla();
  soruBaslat(0);
}

function soruBaslat(n) {
  const q = SORULAR[n];
  const baslangic = db.now() + OYUN.hazirlanSuresi;
  const bitis = baslangic + q.sure * 1000;
  db.set(`${base}/soru`, { no: n, tur: q.tur, metin: q.metin, secenekler: q.secenekler, sure: q.sure, pk: !!q.pk });
  S.cevaplar = {};
  cevaplariDinle(n);
  soruCiz(n);
  durumYaz({ asama: "soru", soruNo: n, baslangic, bitis });
  botlariOynat(n, baslangic, bitis);
  sohbet({ sys: true, text: `❓ Soru ${n + 1} geliyor…` });
}

function cevaplariDinle(n) {
  cevapDinle && cevapDinle();
  S.cevaplar = {};
  cevapDinle = db.onChildAdded(`${base}/cevaplar/${n}`, (uid, c) => {
    if (S.durum.asama !== "soru" || S.durum.soruNo !== n) return;
    S.cevaplar[uid] = c;
    const p = S.oyuncular[uid];
    if (p && !p.bot) sohbet({ uid, ad: p.ad, text: `cevabını kilitledi 🔒 <span class="gold-t">${fmt(c.bahis)}</span>` });
    ses.tik();
    cevapSayaci();
  });
}

function cevapSayaci() {
  const top = cevrimiciler().length;
  const c = Object.keys(S.cevaplar).length;
  $("#ansCount").textContent = c;
  $("#ansTotal").textContent = top;
  $("#ansFill").style.width = (top ? (100 * c) / top : 0) + "%";
  const pot = Object.values(S.cevaplar).reduce((a, x) => a + (Number(x.bahis) || 0), 0);
  sayac($("#pot"), pot, 400);
}

function soruCiz(n) {
  const q = SORULAR[n];
  $("#readyNo").textContent = `Soru ${n + 1}`;
  $("#readyTur").textContent = TUR_ETIKET[q.tur];
  $("#readyPk").classList.toggle("hidden", !q.pk);
  $("#qTur").textContent = TUR_ETIKET[q.tur];
  $("#qPk").classList.toggle("hidden", !q.pk);
  $("#qText").textContent = q.metin;
  const o = $("#opts");
  o.className = "opts n" + q.secenekler.length;
  o.innerHTML = q.secenekler.map((s, i) => `
    <div class="opt o${i}" data-i="${i}">
      <span class="shape">${SEKIL[i]}</span><span class="otext">${esc(s)}</span>
      <span class="cnt">0</span><span class="dist"></span>
    </div>`).join("");
  $("#explain").classList.add("hidden");
  $("#qFoot").classList.remove("hidden");
  $("#pot").dataset.v = 0; $("#pot").textContent = "0";
  cevapSayaci();
}

let sonSaniye = null;
function tik() {
  const d = S.durum;
  if (d.asama === "cevap" || d.asama === "siralama") return otoTik(d);
  if (d.asama !== "soru") return;
  const now = db.now();
  if (now < d.baslangic) {
    if (sahne !== "sHazir") { soruCiz(d.soruNo); sahneGoster("sHazir"); }
    const k = 1 - (d.baslangic - now) / OYUN.hazirlanSuresi;
    $("#readyFill").style.width = Math.max(0, Math.min(100, k * 100)) + "%";
    return;
  }
  if (sahne !== "sSoru") { sahneGoster("sSoru"); ses.basla(); }
  const sure = d.bitis - d.baslangic;
  const kalan = Math.max(0, d.bitis - now);
  const sn = Math.ceil(kalan / 1000);
  $("#tNum").textContent = sn;
  $("#tFg").style.strokeDashoffset = 276.5 * (1 - kalan / sure);
  $("#timer").classList.toggle("low", sn <= 5);
  if (sn !== sonSaniye) { sonSaniye = sn; if (sn <= 5 && sn > 0) ses.geriSayim(); }

  const top = cevrimiciler().length;
  const herkes = top > 0 && Object.keys(S.cevaplar).length >= top && now > d.baslangic + 1500;
  if (kalan <= 0 || herkes) cevapAcikla();
}

// Cevap ve sıralama ekranları belirli süre görünür, sonra kendiliğinden ilerler.
// Düğme her zaman beklemeden ilerletir; ⏸ ile otomatik akış durdurulabilir.
let otoKilit = false;
function otoTik(d) {
  const btn = $("#nextBtn");
  const etiket = d.asama === "cevap" ? "Sıralama →" : d.soruNo + 1 >= SORULAR.length ? "🏁 Finale geç" : "Sonraki soru →";
  if (!oto || !d.otoBitis) { btn.textContent = etiket; return; }
  const kalan = Math.max(0, Math.ceil((d.otoBitis - db.now()) / 1000));
  btn.textContent = `${etiket} (${kalan})`;
  if (kalan <= 0 && !otoKilit) {
    otoKilit = true;
    Promise.resolve(ilerle()).finally(() => setTimeout(() => (otoKilit = false), 300));
  }
}

function otoDegistir() {
  oto = !oto;
  const b = $("#autoBtn");
  b.textContent = oto ? "⏸ Otomatik akışı durdur" : "▶ Otomatik akışı başlat";
  b.classList.toggle("off", !oto);
  const d = S.durum;
  if (oto && (d.asama === "cevap" || d.asama === "siralama")) {
    durumYaz({ ...d, otoBitis: db.now() + (d.asama === "cevap" ? OYUN.cevapGosterim : OYUN.siralamaGosterim) });
  }
  if (!oto && d.otoBitis) durumYaz({ ...d, otoBitis: 0 });
}

// ------------------------------------------------------------
// Cevap açıklama ve puan hesabı
// ------------------------------------------------------------
async function cevapAcikla() {
  const d = S.durum;
  const n = d.soruNo;
  if (S.aciklandi.has(n)) return;
  S.aciklandi.add(n);
  await sleep(500); // son anda gelen cevaplar için kısa tampon
  const q = SORULAR[n];
  const gelen = { ...((await db.get(`${base}/cevaplar/${n}`)) || {}), ...S.cevaplar };
  const sure = d.bitis - d.baslangic;
  const upd = {};
  const dagilim = q.secenekler.map(() => 0);
  const kazananlar = [];
  let dogruSayisi = 0, toplam = 0;
  const takim = { ...S.takim };
  const plat = { ...S.platform };

  for (const uid in gelen) {
    const c = gelen[uid];
    const p = S.oyuncular[uid];
    if (!p) continue;
    if (c.zaman && c.zaman > d.bitis + 1500) continue; // süre bittikten sonra gelen
    const secim = Number(c.secim);
    if (!(secim >= 0 && secim < q.secenekler.length)) continue;
    toplam++;
    dagilim[secim]++;
    const jeton = Number(p.jeton) || 0;
    const bahis = Math.max(0, Math.min(jeton, Math.round(Number(c.bahis) || 0)));
    const dogru = secim === q.dogru;
    let delta, kesinti = 0;
    if (dogru) {
      dogruSayisi++;
      const hiz = Math.max(0, Math.min(1, 1 - ((c.zaman || d.baslangic) - d.baslangic) / sure));
      const bonus = Math.round(OYUN.hizBonusuMaks * hiz);
      const net = Math.round(bahis * (1 - OYUN.komisyon));
      kesinti = bahis - net;
      delta = net + bonus;
      plat.kesinti += kesinti;
      takim[p.takim === "mavi" ? "mavi" : "kirmizi"] += (q.pk ? 2 : 1) * (100 + bonus);
      kazananlar.push({ uid, p, delta, bahis });
    } else {
      delta = -bahis;
      kesinti = bahis;
      plat.kayip += bahis;
    }
    const yeni = {
      ...p,
      jeton: jeton + delta,
      harcanan: (p.harcanan || 0) + bahis,
      platformPayi: (p.platformPayi || 0) + kesinti,
      dogruSayisi: (p.dogruSayisi || 0) + (dogru ? 1 : 0),
      sonDelta: delta,
    };
    S.oyuncular[uid] = yeni;
    upd[`oyuncular/${uid}/jeton`] = yeni.jeton;
    upd[`oyuncular/${uid}/harcanan`] = yeni.harcanan;
    upd[`oyuncular/${uid}/platformPayi`] = yeni.platformPayi;
    upd[`oyuncular/${uid}/dogruSayisi`] = yeni.dogruSayisi;
    upd[`oyuncular/${uid}/sonDelta`] = delta;
    upd[`sonuclar/${n}/${uid}`] = { delta, dogru, bahis, hediye: dogru ? hediyeSec(delta).ikon : null };
  }
  // cevap vermeyenlerin son değişimi sıfırlanır
  for (const uid in S.oyuncular) if (!gelen[uid]) { upd[`oyuncular/${uid}/sonDelta`] = 0; S.oyuncular[uid].sonDelta = 0; }

  S.takim = takim;
  S.platform = plat;
  upd.takim = takim;
  upd.platform = plat;
  upd.sonuc = { no: n, dogru: q.dogru, aciklama: q.aciklama, dagilim, dogruSayisi, toplam };
  const yeniDurum = { ...d, asama: "cevap", otoBitis: db.now() + OYUN.cevapGosterim };
  upd.durum = yeniDurum;
  S.durum = yeniDurum;
  await db.update(base, upd);

  // Görsel açıklama
  sahneGoster("sSoru");
  const o = $("#opts");
  o.classList.add("revealed");
  const enCok = Math.max(1, ...dagilim);
  $$(".opt", o).forEach((el, i) => {
    el.classList.toggle("ok", i === q.dogru);
    $(".cnt", el).textContent = dagilim[i] + " kişi";
    $(".dist", el).style.height = (100 * dagilim[i]) / enCok * 0.6 + "%";
  });
  $("#qFoot").classList.add("hidden");
  const ex = $("#explain");
  ex.innerHTML = `<b>✓ ${dogruSayisi}/${toplam} kişi doğru bildi.</b> ${esc(q.aciklama)}`;
  ex.classList.remove("hidden");
  $("#tNum").textContent = "✓";
  $("#timer").classList.remove("low");
  ciz();
  pkCiz();
  dogruSayisi ? ses.dogru() : ses.yanlis();

  kazananlar.sort((a, b) => b.delta - a.delta);
  if (kazananlar[0] && HEDIYELER.indexOf(hediyeSec(kazananlar[0].delta)) >= 3) buyukHediye(kazananlar[0]);
  for (const k of kazananlar.slice(0, 12)) {
    const h = hediyeSec(k.delta);
    sohbet({ uid: k.uid, ad: k.p.ad, text: `${h.ikon} ${h.ad} gönderdi <b>×${kombo(k.delta)}</b>`, cls: "gift-m" });
  }
  for (const k of kazananlar.slice(0, 6)) {
    hediyeBildir(k);
    await sleep(650);
  }
}

// ------------------------------------------------------------
// Sıralama, final, platform
// ------------------------------------------------------------
function sirali() {
  return Object.entries(S.oyuncular)
    .map(([uid, p]) => ({ uid, ...p }))
    .sort((a, b) => (b.jeton || 0) - (a.jeton || 0) || (a.katilma || 0) - (b.katilma || 0));
}

function siralamaCiz() {
  const list = sirali().slice(0, 7);
  $("#board").innerHTML = list.map((p, i) => {
    const d = p.sonDelta || 0;
    const dl = d > 0 ? `<span class="dl up">▲ +${fmt(d)}</span>` : d < 0 ? `<span class="dl down">▼ ${fmt(d)}</span>` : `<span></span>`;
    return `<div class="row" style="animation-delay:${i * 0.07}s">
      <span class="rk">${["🥇", "🥈", "🥉"][i] || i + 1}</span>
      ${avatar(p.ad, p.uid)}
      <span class="nm">${esc(p.ad)} <span class="team-dot" style="background:${p.takim === "mavi" ? "#2b6cf6" : "#ff2d55"}"></span>${p.yukleme ? `<span class="card-ic" title="Jeton satın aldı">💳×${p.yukleme}</span>` : ""}</span>
      ${dl}
      <span class="jt"><span class="coin"></span> ${fmt(p.jeton)}</span>
    </div>`;
  }).join("") + `<div class="muted" style="margin-top:.6em;font-weight:600">📱 Kendi sıranı telefonunda görebilirsin.</div>`;
}

function finalCiz() {
  const list = sirali();
  const sira = [list[1], list[0], list[2]];
  $("#podium").innerHTML = sira.map((p, i) => {
    if (!p) return "<div></div>";
    const yer = [2, 1, 3][i];
    return `<div class="pod p${yer}">
      ${yer === 1 ? '<div class="crown">👑</div>' : ""}
      ${avatar(p.ad, p.uid)}
      <div class="pn">${esc(p.ad)}</div>
      <div class="pj"><span class="coin"></span> ${fmt(p.jeton)}</div>
      <div class="block">${yer}</div>
    </div>`;
  }).join("");
  const r = S.takim.kirmizi, m = S.takim.mavi;
  $("#teamWin").innerHTML = r === m ? "⚔️ PK berabere bitti!" : r > m ? `⚔️ PK kazananı: <span style="color:#ff6b85">🔴 Kırmızı takım</span>` : `⚔️ PK kazananı: <span style="color:#6cb6ff">🔵 Mavi takım</span>`;
  konfeti();
  ses.final();
}

async function platformaGec() {
  const p = S.platform;
  const toplam = p.kesinti + p.kayip + p.yukleme;
  await db.set(`${base}/platformOzet`, { ...p, toplam });
  durumYaz({ ...S.durum, asama: "platform" });
  localStorage.removeItem("hme-host-oda" + (DEMO ? "-demo" : ""));
}

function gercekCiz() {
  $("#mapList").innerHTML = ESLESME.map((m, i) => `
    <div class="map-row" style="animation-delay:${0.3 + i * 0.45}s">
      <span class="mo"><span class="mi">${m.ikon}</span>${esc(m.oyun)}</span>
      <span class="ar">→</span>
      <span class="mg">${esc(m.gercek)}</span>
    </div>`).join("");
}

function platformCiz() {
  const p = S.platform;
  const toplam = p.kesinti + p.kayip + p.yukleme;
  const yatirilan = Object.values(S.oyuncular).reduce((a, x) => a + (x.harcanan || 0), 0);
  ses.dram();
  setTimeout(() => { sayac($("#platTotal"), toplam, 2200); ses.kasa(); }, 1600);
  setTimeout(() => sayac($("#pKesinti"), p.kesinti, 1200), 2200);
  setTimeout(() => sayac($("#pKayip"), p.kayip, 1200), 2600);
  setTimeout(() => sayac($("#pYukleme"), p.yukleme, 1200), 3000);
  const tl = (p.yuklemeSayisi || 0) * OYUN.yuklemeTL;
  $("#pYuklemeTxt").innerHTML = p.yuklemeSayisi
    ? `<b>${p.yuklemeSayisi} kez</b> “Jeton Yükle”ye basıldı (≈ <b>₺${tl.toLocaleString("tr-TR", { maximumFractionDigits: 2 })}</b>)`
    : "Satın alınan jetonlar <b>(kimse almadı 👏)</b>";
  const ornek = 300, net = Math.round(ornek * (1 - OYUN.komisyon));
  const satirlar = [
    `Sınıf olarak toplam <b class="gold-t">${fmt(yatirilan)}</b> jeton yatırdınız.`,
    `Fark ettiniz mi? ${ornek} jeton yatırıp doğru bildiğinizde sadece <b>${net}</b> kazandınız. Aradaki fark hep platforma gitti.`,
    `Gerçek hayatta kamplardan açılan yayınlarda bu pay <b>%70’e kadar</b> çıkıyor.`,
    `Platform tek bir soruya cevap vermedi, tek bir jeton riske atmadı. <b>Yine de en çok o kazandı.</b>`,
  ];
  $("#platLines").innerHTML = satirlar.map((s, i) => `<div style="animation-delay:${3.6 + i * 0.5}s">${s}</div>`).join("");
}

// ------------------------------------------------------------
// Tepkiler, sohbet, jeton yükleme istekleri
// ------------------------------------------------------------
function tepkiGeldi(key, t) {
  if (!t || (t.t && t.t < S.acilis - 15000)) return;
  if (t.e) {
    kalp(t.e);
    if (Math.random() < 0.25) sohbet({ uid: t.uid, ad: t.ad, text: t.e });
  }
  if (t.m) sohbet({ uid: t.uid, ad: t.ad, text: esc(t.m) });
}

async function istekGeldi(key, r) {
  if (!r || S.islenenIstek.has(key)) return;
  S.islenenIstek.add(key);
  const p = S.oyuncular[r.uid] || (await db.get(`${base}/oyuncular/${r.uid}`));
  if (r.tip === "yukle" && p) {
    const yeni = {
      jeton: (Number(p.jeton) || 0) + OYUN.yuklemeMiktari,
      yukleme: (p.yukleme || 0) + 1,
      platformPayi: (p.platformPayi || 0) + OYUN.yuklemeMiktari,
    };
    Object.assign(p, yeni);
    S.oyuncular[r.uid] = p;
    S.platform.yukleme += OYUN.yuklemeMiktari;
    S.platform.yuklemeSayisi = (S.platform.yuklemeSayisi || 0) + 1;
    await db.update(base, {
      [`oyuncular/${r.uid}/jeton`]: yeni.jeton,
      [`oyuncular/${r.uid}/yukleme`]: yeni.yukleme,
      [`oyuncular/${r.uid}/platformPayi`]: yeni.platformPayi,
      platform: S.platform,
      [`istekler/${key}`]: null,
    });
    sohbet({ uid: r.uid, ad: p.ad, text: `💳 ${fmt(OYUN.yuklemeMiktari)} jeton satın aldı`, cls: "buy" });
    ses.kasa();
  } else {
    db.remove(`${base}/istekler/${key}`);
  }
}

function sohbet({ uid, ad, text, sys, cls = "" }) {
  const c = $("#chat");
  const av = ad ? avatar(ad, uid) : "";
  c.insertAdjacentHTML("beforeend", `<div class="msg ${sys ? "sys" : ""} ${cls}">${av}<div>${ad ? `<span class="mn">${esc(ad)}</span>` : ""}<span class="mt">${text}</span></div></div>`);
  while (c.children.length > 40) c.firstChild.remove();
}

function kalp(e) {
  const layer = $("#hearts");
  const el = document.createElement("span");
  el.className = "floater";
  el.textContent = e;
  el.style.left = 10 + Math.random() * 60 + "%";
  el.style.setProperty("--dx", (Math.random() * 60 - 30) + "px");
  el.style.setProperty("--rot", (Math.random() * 40 - 20) + "deg");
  layer.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

function kombo(delta) { return Math.max(1, Math.round(delta / 50)); }

function hediyeBildir(k) {
  const h = hediyeSec(k.delta);
  const el = document.createElement("div");
  el.className = "gift";
  el.innerHTML = `${avatar(k.p.ad, k.uid)}<div><div class="gn">${esc(k.p.ad)}</div><div class="gs">${h.ad} gönderdi</div></div><span class="gi">${h.ikon}</span><span class="gx">×${kombo(k.delta)}</span>`;
  $("#gifts").appendChild(el);
  ses.hediye();
  for (let i = 0; i < 3; i++) setTimeout(() => kalp(h.ikon), i * 150);
  setTimeout(() => el.remove(), 4100);
  while ($("#gifts").children.length > 4) $("#gifts").firstChild.remove();
}

function buyukHediye(k) {
  const h = hediyeSec(k.delta);
  $("#bigGift").innerHTML = `<div class="bg-in"><div class="bg-ic">${h.ikon}</div><div class="bg-tx">${esc(k.p.ad)} yayına ${h.ad} gönderdi!</div></div>`;
  setTimeout(() => ($("#bigGift").innerHTML = ""), 2500);
}

function pkCiz() {
  const r = S.takim.kirmizi || 0, m = S.takim.mavi || 0;
  const pct = r + m === 0 ? 50 : Math.max(6, Math.min(94, (100 * r) / (r + m)));
  $("#pkFill").style.width = pct + "%";
  $(".pk-vs").style.setProperty("--pos", pct + "%");
  $("#pkRed").textContent = fmt(r);
  $("#pkBlue").textContent = fmt(m);
}

function konfeti() {
  const c = document.createElement("div");
  c.className = "confetti";
  const renkler = ["#fe2c55", "#25f4ee", "#ffc53d", "#8b5cf6", "#22c55e", "#fff"];
  for (let i = 0; i < 140; i++) {
    const p = document.createElement("i");
    p.style.left = Math.random() * 100 + "%";
    p.style.background = renkler[i % renkler.length];
    p.style.animationDuration = 2.5 + Math.random() * 2.5 + "s";
    p.style.animationDelay = Math.random() * 1.5 + "s";
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    c.appendChild(p);
  }
  document.body.appendChild(c);
  setTimeout(() => c.remove(), 7000);
}

// ------------------------------------------------------------
// Test botları
// ------------------------------------------------------------
function botlariOynat(n, baslangic, bitis) {
  const q = SORULAR[n];
  const botlar = Object.entries(S.oyuncular).filter(([, p]) => p.bot);
  for (const [uid, p] of botlar) {
    const gecikme = baslangic - db.now() + 1200 + Math.random() * (bitis - baslangic - 2500);
    setTimeout(() => {
      if (S.durum.asama !== "soru" || S.durum.soruNo !== n) return;
      const dogru = Math.random() < 0.65;
      const secim = dogru ? q.dogru : (q.dogru + 1 + Math.floor(Math.random() * (q.secenekler.length - 1))) % q.secenekler.length;
      const jeton = S.oyuncular[uid]?.jeton || 0;
      const oran = [0.1, 0.25, 0.5, 1][Math.floor(Math.random() * 4)];
      db.set(`${base}/cevaplar/${n}/${uid}`, { secim, bahis: Math.round(jeton * oran), zaman: TS });
    }, Math.max(300, gecikme));
    if (Math.random() < 0.5) setTimeout(() => db.push(`${base}/tepkiler`, { uid, ad: p.ad, e: ["❤️", "🔥", "😂", "👏"][Math.floor(Math.random() * 4)], t: Date.now() }), Math.random() * 8000);
  }
}

// ------------------------------------------------------------
// Kontroller
// ------------------------------------------------------------
$("#nextBtn").onclick = () => { sesHazirla(); ilerle(); };
$("#autoBtn").onclick = otoDegistir;
$("#startBtn").onclick = () => { sesHazirla(); ilerle(); };
$("#botBtn").onclick = () => botEkle(10);
$("#muteBtn").onclick = () => { const v = !sesAcik(); sesAcik(v); $("#muteBtn").textContent = v ? "🔊" : "🔇"; };
$("#fsBtn").onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}));
document.addEventListener("keydown", (e) => {
  if (!kod || e.target.tagName === "INPUT") return;
  if (e.key === " " || e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); if (!$("#nextBtn").disabled) ilerle(); }
  if (e.key === "f" || e.key === "F") $("#fsBtn").click();
  if (e.key === "m" || e.key === "M") $("#muteBtn").click();
  if (e.key === "p" || e.key === "P") otoDegistir();
});

kilit();
