/* =====================================================================
 * EFEK SUARA — DICE
 * ---------------------------------------------------------------------
 * Semua suara dibuat langsung oleh browser (Web Audio API), tanpa file
 * audio, sehingga ringan dan bebas hak cipta.
 *
 *   Suara.benar()  Suara.salah()  Suara.menang()  Suara.kalah()
 *   Suara.tuduh()  Suara.klik()   Suara.pasangTombol(el)
 * ===================================================================== */
(function () {
  "use strict";
  const KUNCI = "detektifAI_suara_v1";
  let aktif = true;
  try { aktif = localStorage.getItem(KUNCI) !== "mati"; } catch (e) { /* abaikan */ }
  let ctx = null, master = null;

  function siapkan() {
    if (!aktif) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  // Browser hanya mengizinkan suara setelah interaksi pertama pengguna
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, () => { if (aktif) siapkan(); }, { once: true, passive: true }));

  /** Satu nada: frekuensi (Hz), mulai (detik dari sekarang), durasi, jenis gelombang, volume */
  function nada(f, mulai, durasi, jenis = "triangle", vol = 0.35, geserKe = null) {
    const c = siapkan(); if (!c) return;
    const t = c.currentTime + mulai;
    const o = c.createOscillator(), g = c.createGain();
    o.type = jenis; o.frequency.setValueAtTime(f, t);
    if (geserKe) o.frequency.exponentialRampToValueAtTime(geserKe, t + durasi);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + durasi);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + durasi + 0.02);
  }
  /** Desis pendek (untuk ketukan mesin tik / genderang) */
  function desis(mulai, durasi, vol = 0.2, frek = 2500) {
    const c = siapkan(); if (!c) return;
    const t = c.currentTime + mulai;
    const n = Math.max(1, Math.floor(c.sampleRate * durasi));
    const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = buf;
    const fl = c.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = frek; fl.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = vol;
    s.connect(fl); fl.connect(g); g.connect(master);
    s.start(t);
  }

  const Suara = {
    get aktif() { return aktif; },
    setAktif(v) {
      aktif = !!v;
      try { localStorage.setItem(KUNCI, aktif ? "nyala" : "mati"); } catch (e) { /* abaikan */ }
      if (aktif) { siapkan(); Suara.klik(); }
      document.querySelectorAll("[data-tombol-suara]").forEach(perbaruiTombol);
    },
    /** Tebakan benar: arpeggio naik yang cerah */
    benar() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nada(f, i * 0.085, 0.28, "triangle", 0.32)); nada(1568, 0.34, 0.35, "sine", 0.12); },
    /** Tebakan salah: dengung rendah turun dua kali */
    salah() { nada(220, 0, 0.22, "sawtooth", 0.16, 180); nada(165, 0.24, 0.38, "sawtooth", 0.16, 110); },
    /** Kasus terpecahkan: fanfare singkat */
    menang() {
      [[392, 0], [523.25, 0.12], [659.25, 0.24], [783.99, 0.36]].forEach(([f, t]) => nada(f, t, 0.22, "square", 0.12));
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => nada(f, 0.52, 0.9, "triangle", 0.16));
    },
    /** Kasus gagal: "wah-wah" menurun */
    kalah() { [[392, 0], [369.99, 0.28], [349.23, 0.56]].forEach(([f, t]) => nada(f, t, 0.26, "triangle", 0.25)); nada(329.63, 0.84, 0.8, "triangle", 0.25, 220); },
    /** Detektif menuduh: genderang singkat + nada tegang naik */
    tuduh() { for (let i = 0; i < 8; i++) desis(i * 0.05, 0.05, 0.12 + i * 0.015, 900); nada(196, 0, 0.5, "sine", 0.18, 392); nada(98, 0.45, 0.25, "sine", 0.35); },
    /** Ketukan mesin tik saat menjawab */
    klik() { desis(0, 0.035, 0.22, 3200); nada(1800, 0, 0.03, "square", 0.03); },
    pasangTombol(el) {
      if (!el) return;
      el.setAttribute("data-tombol-suara", "");
      perbaruiTombol(el);
      el.addEventListener("click", () => Suara.setAktif(!aktif));
    }
  };
  function perbaruiTombol(el) {
    el.textContent = aktif ? "🔊" : "🔇";
    el.title = aktif ? "Suara menyala (klik untuk mematikan)" : "Suara mati (klik untuk menyalakan)";
    el.setAttribute("aria-label", el.title);
  }
  window.Suara = Suara;
})();
