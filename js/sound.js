// Basit ses efektleri (dosya gerekmez, Web Audio ile üretilir)
let ctx = null;
let acik = true;

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
export function sesAcik(v) { if (v !== undefined) acik = v; return acik; }
export function sesHazirla() { try { ac(); } catch {} }

function ton(frek, sure = 0.15, tip = "sine", gecikme = 0, hacim = 0.18) {
  if (!acik) return;
  try {
    const c = ac();
    const o = c.createOscillator(), g = c.createGain();
    o.type = tip; o.frequency.value = frek;
    const t = c.currentTime + gecikme;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(hacim, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    o.connect(g).connect(c.destination);
    o.start(t); o.stop(t + sure + 0.02);
  } catch {}
}

export const ses = {
  katil: () => { ton(660, 0.1, "triangle"); ton(990, 0.14, "triangle", 0.08); },
  tik: () => ton(1200, 0.05, "square", 0, 0.06),
  geriSayim: () => ton(520, 0.12, "triangle"),
  basla: () => { ton(523, 0.12, "triangle"); ton(659, 0.12, "triangle", 0.1); ton(784, 0.22, "triangle", 0.2); },
  dogru: () => { ton(784, 0.12, "sine"); ton(1047, 0.25, "sine", 0.1); },
  yanlis: () => { ton(220, 0.25, "sawtooth", 0, 0.1); ton(180, 0.3, "sawtooth", 0.15, 0.1); },
  hediye: () => { ton(1318, 0.08, "sine", 0, 0.1); ton(1760, 0.12, "sine", 0.06, 0.1); },
  kasa: () => { [0, 0.07, 0.14, 0.21].forEach((d, i) => ton(900 + i * 150, 0.09, "square", d, 0.07)); },
  final: () => { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => ton(f, 0.25, "triangle", i * 0.14)); },
  dram: () => { ton(110, 1.2, "sawtooth", 0, 0.12); ton(116, 1.2, "sawtooth", 0, 0.08); },
};
