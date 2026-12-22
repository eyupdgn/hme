// ============================================================
//  OYUNCU (telefon) EKRANI
// ============================================================
import { connect, DEMO, TS } from "./db.js";
import { OYUN } from "./config.js";
import { TUR_ETIKET } from "./questions.js";
import { ESLESME } from "./gercek.js";
import { $, $$, esc, fmt, avatar, TEPKILER, MESAJLAR, temizAd, sayac, hediyeSec } from "./util.js";
import { ses, sesHazirla } from "./sound.js";

const SEKIL = ["▲", "◆", "●", "■"];
const params = new URLSearchParams(location.search);
let kod = (params.get("oda") || "").replace(/\D/g, "").slice(0, 4);
let db, base, uid;

const S = {
  durum: null, soru: null, sonuc: null, ben: null, oyuncular: {},
  oran: 0.25, cevaplanan: new Set(), gorunum: null, sonGosterilen: null, sonJeton: null,
};
let tikId = null;
let sonuclarDinle = null;

// ------------------------------------------------------------
// Başlangıç
// ------------------------------------------------------------
async function boot() {
  if (DEMO) document.body.insertAdjacentHTML("beforeend", '<div class="demo-badge">🧪 DEMO</div>');
  $("#chName").textContent = OYUN.kanalAdi;
  $("#packAmt").textContent = fmt(OYUN.yuklemeMiktari);
  $("#packPrice").textContent = "₺" + OYUN.yuklemeTL.toLocaleString("tr-TR");
  $("#backHome").href = "index.html" + (DEMO ? "?demo=1" : "");
  $("#nameIn").value = localStorage.getItem("hme-ad") || "";
  if (!kod) $("#codeWrap").classList.remove("hidden");
  goster("vJoin");
  $("#joinBtn").disabled = true;
  $("#joinBtn").textContent = "Bağlanılıyor…";
  try {
    db = await connect();
    uid = db.uid;
  } catch (e) {
    $("#joinErr").textContent = "Bağlantı kurulamadı. İnternetini kontrol et.";
    console.error(e);
    return;
  }
  $("#joinBtn").disabled = false;
  $("#joinBtn").textContent = "Yayına katıl";

  // Daha önce bu odaya katıldıysa doğrudan devam et
  if (kod) {
    const ben = await db.get(`odalar/${kod}/oyuncular/${uid}`).catch(() => null);
    if (ben) return odayaBaglan();
  }
}

$("#joinForm").onsubmit = async (e) => {
  e.preventDefault();
  sesHazirla();
  const err = $("#joinErr");
  err.textContent = "";
  if (!kod) kod = $("#codeIn").value.replace(/\D/g, "");
  const ad = temizAd($("#nameIn").value);
  if (kod.length !== 4) { err.textContent = "4 haneli oda kodunu yaz."; kod = ""; return; }
  if (ad.length < 2) { err.textContent = "Takma adın en az 2 harf olmalı."; return; }
  $("#joinBtn").disabled = true;
  try {
    const meta = await db.get(`odalar/${kod}/meta`);
    if (!meta) { $("#joinBtn").disabled = false; if (params.get("oda")) return goster("vYok"); err.textContent = "Bu kodla bir yayın yok."; kod = ""; return; }
    localStorage.setItem("hme-ad", ad);
    const mevcut = await db.get(`odalar/${kod}/oyuncular/${uid}`);
    if (!mevcut) {
      const hepsi = (await db.get(`odalar/${kod}/oyuncular`)) || {};
      const r = Object.values(hepsi).filter((p) => p.takim === "kirmizi").length;
      const m = Object.values(hepsi).filter((p) => p.takim === "mavi").length;
      await db.set(`odalar/${kod}/oyuncular/${uid}`, {
        ad, takim: r <= m ? "kirmizi" : "mavi",
        jeton: OYUN.baslangicJeton, yukleme: 0, harcanan: 0, platformPayi: 0, dogruSayisi: 0,
        katilma: TS, cevrimici: true,
      });
    } else {
      await db.set(`odalar/${kod}/oyuncular/${uid}/ad`, ad);
    }
    ses.katil();
    odayaBaglan();
  } catch (e2) {
    console.error(e2);
    err.textContent = "Katılamadın: " + e2.message;
    $("#joinBtn").disabled = false;
  }
};

// Oyun sırasında telefon ekranı kararmasın (destekleyen tarayıcılarda)
let kilitEkran = null;
async function ekranAcikTut() {
  try {
    if ("wakeLock" in navigator && document.visibilityState === "visible" && !kilitEkran) {
      kilitEkran = await navigator.wakeLock.request("screen");
      kilitEkran.addEventListener("release", () => (kilitEkran = null));
    }
  } catch {}
}
document.addEventListener("visibilitychange", () => { if (base) ekranAcikTut(); });

function odayaBaglan() {
  base = `odalar/${kod}`;
  ekranAcikTut();
  history.replaceState(null, "", `play.html?oda=${kod}` + (DEMO ? "&demo=1" : ""));
  db.presence(`${base}/oyuncular/${uid}/cevrimici`);
  $("#meBar").classList.remove("hidden");
  $("#bottom").classList.remove("hidden");
  $("#reacts").innerHTML = TEPKILER.map((e) => `<button data-e="${e}">${e}</button>`).join("");
  $("#msgList").innerHTML = MESAJLAR.map((m) => `<button>${esc(m)}</button>`).join("");

  db.onValue(`${base}/oyuncular`, (v) => {
    S.oyuncular = v || {};
    $("#viewers").textContent = fmt(Object.values(S.oyuncular).filter((p) => p.cevrimici !== false).length);
    benGuncelle(S.oyuncular[uid]);
  });
  db.onValue(`${base}/soru`, (v) => { S.soru = v; ciz(); });
  db.get(`${base}/meta/soruSayisi`).then((v) => (S.soruSayisi = v || 99));
  db.onValue(`${base}/sonuc`, (v) => { S.sonuc = v; ciz(); });
  db.onValue(`${base}/durum`, (v) => {
    if (!v) return goster("vYok");
    S.durum = v;
    ciz();
  });
  tikId = setInterval(tik, 100);
}

function benGuncelle(p) {
  if (!p) return;
  const onceki = S.ben;
  S.ben = p;
  $("#meAv").innerHTML = avatar(p.ad, uid);
  $("#meName").textContent = p.ad;
  const t = $("#meTeam");
  t.className = "team " + p.takim;
  t.textContent = p.takim === "mavi" ? "🔵 Mavi" : "🔴 Kırmızı";
  sayac($("#wallet"), p.jeton || 0, 600);
  $("#storeBal").textContent = fmt(p.jeton);
  if (onceki && (p.yukleme || 0) > (onceki.yukleme || 0)) {
    toast(`💳 +${fmt(OYUN.yuklemeMiktari)} jeton yüklendi`);
    $(".wallet").classList.remove("bump"); void $(".wallet").offsetWidth; $(".wallet").classList.add("bump");
  }
  if (S.gorunum === "vLobi") lobiCiz();
  if (S.gorunum === "vSoru") bahisCiz();
  if (S.gorunum === "vSonuc") $("#resBal").textContent = fmt(p.jeton);
}

// ------------------------------------------------------------
// Görünüm seçimi
// ------------------------------------------------------------
function goster(id) {
  if (S.gorunum === id) return;
  S.gorunum = id;
  $$(".view").forEach((v) => v.classList.toggle("hidden", v.id !== id));
  document.body.classList.remove("st-ok", "st-bad");
}

function ciz() {
  const d = S.durum;
  if (!d || !S.ben) return;
  const n = d.soruNo ?? 0;
  $("#qCount").textContent = d.asama === "lobi" ? "" : `Soru ${n + 1}`;
  switch (d.asama) {
    case "lobi": case "geri": goster("vLobi"); lobiCiz(); break;
    case "soru": soruDurumu(); break;
    case "cevap": sonucGoster(n); break;
    case "siralama": siraGoster(); break;
    case "final": finalGoster(); break;
    case "platform": platformGoster(); break;
    case "gercek": gercekGoster(); break;
  }
}

function lobiCiz() {
  const p = S.ben;
  $("#lobiAv").innerHTML = avatar(p.ad, uid);
  $("#teamCard").innerHTML = `Takımın: <span class="team ${p.takim}">${p.takim === "mavi" ? "🔵 Mavi" : "🔴 Kırmızı"}</span> · <span class="coin"></span> ${fmt(p.jeton)}`;
}

function soruDurumu() {
  const d = S.durum, q = S.soru;
  if (!q || q.no !== d.soruNo) return;
  const now = db.now();
  if (now < d.baslangic) {
    $("#hNo").textContent = `Soru ${d.soruNo + 1}`;
    $("#hTur").textContent = TUR_ETIKET[q.tur] || "";
    $("#hPk").classList.toggle("hidden", !q.pk);
    goster("vHazir");
    return;
  }
  if (S.cevaplanan.has(d.soruNo)) return goster("vKilit");
  if (now > d.bitis) { goster("vKilit"); $("#lockedOpt").innerHTML = "⏱ Süre doldu"; $("#lockedOpt").style.setProperty("--oc", "#333"); $("#lockedBet").textContent = "0"; return; }
  if (S.gorunum !== "vSoru" || S.sonGosterilen !== d.soruNo) soruCiz();
}

function soruCiz() {
  const q = S.soru;
  S.sonGosterilen = q.no;
  $("#qTur").textContent = (q.pk ? "⚔️ PK · " : "") + (TUR_ETIKET[q.tur] || "");
  $("#qText").textContent = q.metin;
  const a = $("#answers");
  a.className = "answers n" + q.secenekler.length;
  a.innerHTML = q.secenekler.map((s, i) => `<button class="ans a${i}" data-i="${i}"><span class="sh">${SEKIL[i]}</span><span>${esc(s)}</span></button>`).join("");
  bahisCiz();
  goster("vSoru");
  if (navigator.vibrate) navigator.vibrate(60);
}

function bahis() {
  const j = Math.max(0, S.ben?.jeton || 0);
  if (j <= 0) return 0;
  return Math.max(Math.min(OYUN.minBahis, j), Math.round(j * S.oran));
}

function bahisCiz() {
  $$("#betChips button").forEach((b) => b.classList.toggle("on", Number(b.dataset.r) === S.oran));
  $("#betVal").innerHTML = `<span class="coin"></span> ${fmt(bahis())}`;
  const bos = (S.ben?.jeton || 0) <= 0;
  $("#broke").classList.toggle("hidden", !bos);
  $("#betChips").style.opacity = bos ? 0.35 : 1;
}

function tik() {
  const d = S.durum;
  if (d && d.asama === "siralama") {
    const var_ = d.otoBitis && d.otoBitis > db.now();
    $("#nextBar").classList.toggle("hidden", !var_);
    if (var_) $("#nextFill").style.transform = `scaleX(${Math.max(0, (d.otoBitis - db.now()) / OYUN.siralamaGosterim)})`;
    $("#nextBar span").textContent = d.soruNo + 1 >= (S.soruSayisi || 99) ? "Final geliyor" : "Sonraki soru geliyor";
  }
  if (!d || d.asama !== "soru") return;
  const now = db.now();
  if ((now >= d.baslangic && S.gorunum === "vHazir") || (now > d.bitis && S.gorunum === "vSoru")) soruDurumu();
  if (S.gorunum === "vSoru") {
    const k = Math.max(0, Math.min(1, (d.bitis - now) / (d.bitis - d.baslangic)));
    $("#timeFill").style.transform = `scaleX(${k})`;
  }
}

async function cevapla(i) {
  const d = S.durum;
  if (!d || d.asama !== "soru" || S.cevaplanan.has(d.soruNo) || db.now() > d.bitis) return;
  S.cevaplanan.add(d.soruNo);
  const b = bahis();
  const q = S.soru;
  $("#lockedOpt").className = "locked-opt";
  $("#lockedOpt").style.setProperty("--oc", ["#e8335a", "#1fb5c9", "#e7a316", "#7c4dff"][i]);
  $("#lockedOpt").innerHTML = `<span class="sh">${SEKIL[i]}</span><span>${esc(q.secenekler[i])}</span>`;
  $("#lockedBet").textContent = fmt(b);
  goster("vKilit");
  ses.tik();
  if (navigator.vibrate) navigator.vibrate(30);
  try {
    await db.set(`${base}/cevaplar/${d.soruNo}/${uid}`, { secim: i, bahis: b, zaman: TS });
  } catch (e) {
    S.cevaplanan.delete(d.soruNo);
    toast("Cevap gönderilemedi, tekrar dene");
    goster("vSoru");
  }
}

// ------------------------------------------------------------
// Sonuç, sıralama, final
// ------------------------------------------------------------
async function sonucGoster(n) {
  if (!S.sonuc || S.sonuc.no !== n) return;
  const key = "sonuc-" + n;
  if (S.gorunum === "vSonuc" && S.sonGosterilen === key) return;
  S.sonGosterilen = key;
  const r = await db.get(`${base}/sonuclar/${n}/${uid}`);
  const q = S.soru;
  const dogruMetin = q && q.no === n ? q.secenekler[S.sonuc.dogru] : "";
  $("#resCorrect").innerHTML = `Doğru cevap: <b>${SEKIL[S.sonuc.dogru]} ${esc(dogruMetin)}</b>`;
  const dl = $("#resDelta");
  $("#resGift").classList.add("hidden");
  if (!r) {
    $("#resIc").textContent = "⏱";
    $("#resTitle").textContent = "Cevap vermedin";
    dl.className = "res-delta zero"; dl.textContent = "Jetonun yerinde duruyor";
  } else if (r.dogru) {
    const h = hediyeSec(r.delta);
    $("#resIc").textContent = h.ikon;
    $("#resTitle").textContent = ["Doğru! 🎉", "Harika! 🔥", "Bildin! 👏"][n % 3];
    $("#resGift").innerHTML = `Yayına <b>${h.ikon} ${h.ad}</b> gönderdin`;
    $("#resGift").classList.remove("hidden");
    dl.className = "res-delta up"; dl.textContent = "+" + fmt(r.delta);
    document.body.classList.add("st-ok");
    ses.dogru();
    if (navigator.vibrate) navigator.vibrate([40, 40, 80]);
  } else {
    $("#resIc").textContent = "💸";
    $("#resTitle").textContent = "Yanlış…";
    dl.className = "res-delta " + (r.delta < 0 ? "down" : "zero");
    dl.textContent = r.delta < 0 ? fmt(r.delta) : "Jeton yatırmamıştın";
    document.body.classList.add("st-bad");
    ses.yanlis();
    if (navigator.vibrate) navigator.vibrate(200);
  }
  $("#resBal").textContent = fmt(S.ben.jeton);
  S.gorunum = null;
  goster("vSonuc");
  if (r?.dogru) document.body.classList.add("st-ok"); else if (r) document.body.classList.add("st-bad");
}

function siram() {
  const list = Object.entries(S.oyuncular).sort((a, b) => (b[1].jeton || 0) - (a[1].jeton || 0) || (a[1].katilma || 0) - (b[1].katilma || 0));
  return { no: list.findIndex(([u]) => u === uid) + 1, of: list.length, list };
}

function siraGoster() {
  const { no, of, list } = siram();
  $("#rankNo").textContent = no || "-";
  $("#rankOf").textContent = of;
  $("#rankBal").textContent = fmt(S.ben.jeton);
  let hint = "";
  if (no === 1) hint = "👑 Zirvedesin! Koru bakalım.";
  else if (no > 1) {
    const ust = list[no - 2][1];
    hint = `⬆️ Bir üst sıra için ${fmt((ust.jeton || 0) - (S.ben.jeton || 0) + 1)} jeton daha`;
  }
  $("#rankHint").textContent = hint;
  $("#top3").innerHTML = list.slice(0, 3).map(([u, p], i) => `
    <div class="t3 ${u === uid ? "me" : ""}"><span class="t3-r">${["🥇", "🥈", "🥉"][i]}</span>${avatar(p.ad, u)}<span class="t3-n">${esc(p.ad)}</span><span class="t3-j"><span class="coin"></span> ${fmt(p.jeton)}</span></div>`).join("");
  goster("vSira");
}

function finalGoster() {
  const { no, of } = siram();
  $("#finNo").textContent = no || "-";
  $("#finOf").textContent = of;
  $("#finBal").textContent = fmt(S.ben.jeton);
  $("#finIc").textContent = ["🏆", "🥈", "🥉"][no - 1] || "🏁";
  $("#finTitle").textContent = no === 1 ? "Yayının birincisi sensin!" : no <= 3 ? "Kürsüdesin!" : "Yayın bitti!";
  if (S.gorunum !== "vFinal") { ses.final(); if (no <= 3 && navigator.vibrate) navigator.vibrate([80, 60, 80, 60, 200]); }
  goster("vFinal");
}

function gercekGoster() {
  $("#pMap").innerHTML = ESLESME.map((m) => `
    <div class="pm"><span class="pm-i">${m.ikon}</span><div><b>${esc(m.oyun)}</b><span>${esc(m.gercek)}</span></div></div>`).join("");
  goster("vGercek");
}

function platformGoster() {
  const p = S.ben;
  $("#stHarcanan").textContent = fmt(p.harcanan);
  $("#stPay").textContent = fmt(p.platformPayi);
  $("#stYukleme").textContent = p.yukleme ? `${p.yukleme}× (₺${(p.yukleme * OYUN.yuklemeTL).toLocaleString("tr-TR", { maximumFractionDigits: 2 })})` : "Yok 👏";
  $("#stDogru").textContent = p.dogruSayisi || 0;
  goster("vPlatform");
}

// ------------------------------------------------------------
// Etkileşimler: bahis, cevap, tepki, mesaj, mağaza
// ------------------------------------------------------------
$("#betChips").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  S.oran = Number(b.dataset.r);
  bahisCiz();
  ses.tik();
};
$("#answers").onclick = (e) => {
  const b = e.target.closest(".ans");
  if (b) cevapla(Number(b.dataset.i));
};

let sonTepki = 0;
$("#reacts").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b || !base) return;
  kalp(b.dataset.e);
  const now = Date.now();
  if (now - sonTepki < 350) return;
  sonTepki = now;
  db.push(`${base}/tepkiler`, { uid, ad: S.ben?.ad || "?", e: b.dataset.e, t: now });
};

let sonMesaj = 0;
$("#msgBtn").onclick = () => $("#msgBg").classList.remove("hidden");
$("#msgClose").onclick = () => $("#msgBg").classList.add("hidden");
$("#msgList").onclick = (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const now = Date.now();
  if (now - sonMesaj < 3000) return toast("Biraz yavaş 🙂");
  sonMesaj = now;
  db.push(`${base}/tepkiler`, { uid, ad: S.ben?.ad || "?", m: b.textContent, t: now });
  $("#msgBg").classList.add("hidden");
  toast("Mesajın büyük ekranda 📺");
};

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-store]")) { $("#storeBal").textContent = fmt(S.ben?.jeton); $("#storeBg").classList.remove("hidden"); }
});
$("#storeClose").onclick = () => $("#storeBg").classList.add("hidden");
$("#storeBg").onclick = (e) => { if (e.target.id === "storeBg") $("#storeBg").classList.add("hidden"); };
$("#msgBg").onclick = (e) => { if (e.target.id === "msgBg") $("#msgBg").classList.add("hidden"); };
let sonAlim = 0;
$("#buyBtn").onclick = async () => {
  if (!base) return;
  const now = Date.now();
  if (now - sonAlim < 4000) return toast("İşlem sürüyor…");
  sonAlim = now;
  await db.push(`${base}/istekler`, { uid, tip: "yukle", t: now });
  $("#storeBg").classList.add("hidden");
  toast("Ödeme işleniyor… 💳");
};

function kalp(e) {
  const el = document.createElement("span");
  el.className = "floater";
  el.textContent = e;
  el.style.left = Math.random() * 50 + "%";
  el.style.setProperty("--dx", (Math.random() * 40 - 20) + "px");
  $("#hearts").appendChild(el);
  setTimeout(() => el.remove(), 2700);
}

let toastT;
function toast(m) {
  const t = $("#toast");
  t.textContent = m;
  t.classList.add("show");
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove("show"), 2200);
}

boot();
