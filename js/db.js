// ============================================================
//  Veri katmanı
//  - Normal mod: Firebase Realtime Database + anonim giriş
//  - Demo modu (?demo=1): internet/Firebase gerekmeden, aynı
//    tarayıcıdaki sekmeler arasında localStorage ile çalışır.
//    Prova ve test için idealdir.
// ============================================================
import { firebaseConfig } from "./config.js";

const FB = "https://www.gstatic.com/firebasejs/12.19.0/";
export const DEMO = new URLSearchParams(location.search).get("demo") === "1";

// Firebase'in "sunucu zamanı" yer tutucusu yerine kullandığımız işaret.
export const TS = { ".sv": "timestamp" };

function splitPath(p) { return p.split("/").filter(Boolean); }
function getAt(tree, path) {
  let cur = tree;
  for (const k of splitPath(path)) { if (cur == null || typeof cur !== "object") return null; cur = cur[k]; }
  return cur === undefined ? null : cur;
}
function setAt(tree, path, val) {
  const keys = splitPath(path);
  let cur = tree;
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] == null || typeof cur[keys[i]] !== "object") cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  const last = keys[keys.length - 1];
  if (val === null || val === undefined) delete cur[last]; else cur[last] = val;
}
function resolveTS(v) {
  if (v && typeof v === "object") {
    if (v[".sv"] === "timestamp") return Date.now();
    const o = Array.isArray(v) ? [] : {};
    for (const k in v) o[k] = resolveTS(v[k]);
    return o;
  }
  return v;
}
function pushId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// ------------------------------------------------------------
// Demo (yerel) uygulaması
// ------------------------------------------------------------
function makeLocalDB() {
  const KEY = "hme-demo-db";
  const chan = "BroadcastChannel" in window ? new BroadcastChannel("hme-demo") : null;
  const listeners = new Set();
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } };
  const write = (t) => { localStorage.setItem(KEY, JSON.stringify(t)); notify(); chan && chan.postMessage(1); };
  function notify() { const t = read(); listeners.forEach((l) => l(t)); }
  chan && (chan.onmessage = notify);
  window.addEventListener("storage", (e) => { if (e.key === KEY) notify(); });

  let uid = sessionStorage.getItem("hme-demo-uid");
  if (!uid) { uid = "demo_" + pushId(); sessionStorage.setItem("hme-demo-uid", uid); }
  const presence = [];
  window.addEventListener("beforeunload", () => presence.forEach((p) => api.set(p, false)));

  const api = {
    uid, demo: true,
    async init() { return uid; },
    now: () => Date.now(),
    async get(p) { return getAt(read(), p); },
    async set(p, v) { const t = read(); setAt(t, p, resolveTS(v)); write(t); },
    async update(base, obj) {
      const t = read();
      for (const k in obj) setAt(t, base.replace(/\/$/, "") + "/" + k, resolveTS(obj[k]));
      write(t);
    },
    async push(p, v) { const k = pushId(); await api.set(p + "/" + k, v); return k; },
    async remove(p) { await api.set(p, null); },
    onValue(p, cb) {
      let last;
      const l = (t) => { const v = getAt(t, p); const s = JSON.stringify(v); if (s !== last) { last = s; cb(v); } };
      listeners.add(l); l(read());
      return () => listeners.delete(l);
    },
    onChildAdded(p, cb) {
      const seen = new Set();
      const l = (t) => {
        const v = getAt(t, p) || {};
        for (const k of Object.keys(v).sort()) if (!seen.has(k)) { seen.add(k); cb(k, v[k]); }
      };
      listeners.add(l); l(read());
      return () => listeners.delete(l);
    },
    async presence(p) { presence.push(p); await api.set(p, true); },
    async wipe() { localStorage.removeItem(KEY); notify(); },
  };
  return api;
}

// ------------------------------------------------------------
// Firebase uygulaması
// ------------------------------------------------------------
async function makeFirebaseDB() {
  const [{ initializeApp }, auth, rtdb] = await Promise.all([
    import(FB + "firebase-app.js"),
    import(FB + "firebase-auth.js"),
    import(FB + "firebase-database.js"),
  ]);
  const app = initializeApp(firebaseConfig);
  const a = auth.getAuth(app);
  const db = rtdb.getDatabase(app);
  const R = (p) => rtdb.ref(db, p);
  const conv = (v) => {
    if (v && typeof v === "object") {
      if (v[".sv"] === "timestamp") return rtdb.serverTimestamp();
      const o = Array.isArray(v) ? [] : {};
      for (const k in v) o[k] = conv(v[k]);
      return o;
    }
    return v;
  };
  let offset = 0;
  rtdb.onValue(R(".info/serverTimeOffset"), (s) => { offset = s.val() || 0; });

  const api = {
    uid: null, demo: false,
    async init() {
      const cred = a.currentUser ? { user: a.currentUser } : await new Promise((res, rej) => {
        const un = auth.onAuthStateChanged(a, (u) => { un(); u ? res({ user: u }) : auth.signInAnonymously(a).then(res, rej); });
      });
      api.uid = cred.user.uid;
      return api.uid;
    },
    now: () => Date.now() + offset,
    async get(p) { const s = await rtdb.get(R(p)); return s.exists() ? s.val() : null; },
    set: (p, v) => rtdb.set(R(p), conv(v)),
    update: (base, obj) => {
      const o = {};
      for (const k in obj) o[k] = conv(obj[k]);
      return rtdb.update(R(base), o);
    },
    async push(p, v) { const r = rtdb.push(R(p)); await rtdb.set(r, conv(v)); return r.key; },
    remove: (p) => rtdb.remove(R(p)),
    onValue(p, cb) { return rtdb.onValue(R(p), (s) => cb(s.exists() ? s.val() : null)); },
    onChildAdded(p, cb) { return rtdb.onChildAdded(R(p), (s) => cb(s.key, s.val())); },
    async presence(p) {
      rtdb.onValue(R(".info/connected"), (s) => {
        if (s.val() === true) { rtdb.onDisconnect(R(p)).set(false); rtdb.set(R(p), true); }
      });
    },
  };
  return api;
}

export async function connect() {
  const db = DEMO ? makeLocalDB() : await makeFirebaseDB();
  await db.init();
  return db;
}
