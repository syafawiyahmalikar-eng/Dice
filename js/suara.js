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
  const KUNCI_MUSIK = "detektifAI_musik_v1";
  const VOL_MUSIK = 0.22;       // volume musik latar (0..1)
  const VOL_REDAM = 0.07;       // volume saat momen penting (menuduh, hasil)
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

  /* ---------------- MUSIK LATAR (file audio, diulang) ---------------- */
  let musikAktif = true;
  try { musikAktif = localStorage.getItem(KUNCI_MUSIK) !== "mati"; } catch (e) { /* abaikan */ }
  let audio = null, timerFade = null, timerRedam = null;
  const sumberMusik = () => (document.querySelector("meta[name=musik-latar]") || {}).content || null;
  function ambilAudio() {
    if (audio || !sumberMusik()) return audio;
    audio = new Audio(sumberMusik());
    audio.loop = true; audio.preload = "auto"; audio.volume = 0;
    return audio;
  }
  function fade(ke, ms = 900) {
    const a = ambilAudio(); if (!a) return;
    clearInterval(timerFade);
    const awal = a.volume, langkah = 20, n = Math.max(1, Math.round(ms / langkah)); let i = 0;
    timerFade = setInterval(() => {
      i++; a.volume = Math.max(0, Math.min(1, awal + (ke - awal) * (i / n)));
      if (i >= n) { clearInterval(timerFade); if (ke === 0) a.pause(); }
    }, langkah);
  }
  function putarMusik() {
    if (!musikAktif) return;
    const a = ambilAudio(); if (!a) return;
    const p = a.play(); if (p && p.catch) p.catch(() => { /* menunggu interaksi pengguna */ });
    fade(VOL_MUSIK);
  }
  ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, () => { if (musikAktif && (!audio || audio.paused)) putarMusik(); }, { passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (!audio) return;
    if (document.hidden) audio.pause(); else if (musikAktif) putarMusik();
  });
  /** Pelankan musik sejenak agar efek suara penting terdengar jelas */
  function redam(ms = 1800) {
    if (!audio || audio.paused) return;
    clearTimeout(timerRedam); fade(VOL_REDAM, 200);
    timerRedam = setTimeout(() => { if (musikAktif) fade(VOL_MUSIK, 900); }, ms);
  }

  const Suara = {
    get aktif() { return aktif; },
    setAktif(v) {
      aktif = !!v;
      try { localStorage.setItem(KUNCI, aktif ? "nyala" : "mati"); } catch (e) { /* abaikan */ }
      if (aktif) { siapkan(); Suara.klik(); }
      document.querySelectorAll("[data-tombol-suara]").forEach(perbaruiTombol);
    },
    get musikAktif() { return musikAktif; },
    setMusik(v) {
      musikAktif = !!v;
      try { localStorage.setItem(KUNCI_MUSIK, musikAktif ? "nyala" : "mati"); } catch (e) { /* abaikan */ }
      musikAktif ? putarMusik() : fade(0, 500);
      document.querySelectorAll("[data-tombol-musik]").forEach(perbaruiTombolMusik);
    },
    pasangTombolMusik(el) {
      if (!el) return;
      if (!sumberMusik()) { el.hidden = true; return; }
      el.setAttribute("data-tombol-musik", "");
      perbaruiTombolMusik(el);
      el.addEventListener("click", (e) => { e.stopPropagation(); Suara.setMusik(!musikAktif); });
    },
    redam,
    /** Tebakan benar: arpeggio naik yang cerah */
    benar() { redam(1500); [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nada(f, i * 0.085, 0.28, "triangle", 0.32)); nada(1568, 0.34, 0.35, "sine", 0.12); },
    /** Tebakan salah: dengung rendah turun dua kali */
    salah() { redam(1300); nada(220, 0, 0.22, "sawtooth", 0.16, 180); nada(165, 0.24, 0.38, "sawtooth", 0.16, 110); },
    /** Kasus terpecahkan: fanfare singkat */
    menang() { redam(2600);
      [[392, 0], [523.25, 0.12], [659.25, 0.24], [783.99, 0.36]].forEach(([f, t]) => nada(f, t, 0.22, "square", 0.12));
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => nada(f, 0.52, 0.9, "triangle", 0.16));
    },
    /** Kasus gagal: "wah-wah" menurun */
    kalah() { redam(2600); [[392, 0], [369.99, 0.28], [349.23, 0.56]].forEach(([f, t]) => nada(f, t, 0.26, "triangle", 0.25)); nada(329.63, 0.84, 0.8, "triangle", 0.25, 220); },
    /** Detektif menuduh: genderang singkat + nada tegang naik */
    tuduh() { redam(2200); for (let i = 0; i < 8; i++) desis(i * 0.05, 0.05, 0.12 + i * 0.015, 900); nada(196, 0, 0.5, "sine", 0.18, 392); nada(98, 0.45, 0.25, "sine", 0.35); },
    /** Pindah layar: desis "wuss" yang menyapu + ketukan lembut di akhir */
    transisi() {
      const c = siapkan(); if (!c) return;
      const t = c.currentTime, dur = 0.42;
      const n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1);
      const s = c.createBufferSource(); s.buffer = buf;
      const fl = c.createBiquadFilter(); fl.type = "bandpass"; fl.Q.value = 1.2;
      fl.frequency.setValueAtTime(350, t); fl.frequency.exponentialRampToValueAtTime(3200, t + dur * 0.55); fl.frequency.exponentialRampToValueAtTime(700, t + dur);
      const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
      nada(120, dur * 0.5, 0.18, "sine", 0.22, 70);
    },
    /** Tombol biasa: klik lembut */
    tombol() { nada(880, 0, 0.05, "sine", 0.08); nada(1320, 0.03, 0.05, "sine", 0.05); },
    /** Masuk dari layar sambutan: nada naik menegangkan lalu dentuman */
    masuk() {
      redam(2400);
      const c = siapkan(); if (!c) return;
      nada(110, 0, 0.9, "sawtooth", 0.06, 440);
      nada(220, 0, 0.9, "triangle", 0.1, 880);
      for (let i = 0; i < 10; i++) desis(i * 0.07, 0.06, 0.05 + i * 0.012, 1200 + i * 150);
      nada(65, 0.88, 0.7, "sine", 0.5, 40);
      desis(0.88, 0.5, 0.35, 180);
      [523.25, 659.25, 783.99].forEach((f) => nada(f, 0.95, 0.9, "triangle", 0.09));
    },
    /** Ketukan mesin tik saat menjawab */
    klik() { desis(0, 0.035, 0.22, 3200); nada(1800, 0, 0.03, "square", 0.03); },
    pasangTombol(el) {
      if (!el) return;
      el.setAttribute("data-tombol-suara", "");
      perbaruiTombol(el);
      el.addEventListener("click", () => Suara.setAktif(!aktif));
    }
  };
  function perbaruiTombolMusik(el) {
    el.classList.toggle("mati", !musikAktif);
    el.textContent = "🎵";
    el.title = musikAktif ? "Musik latar menyala (klik untuk mematikan)" : "Musik latar mati (klik untuk menyalakan)";
    el.setAttribute("aria-label", el.title);
  }
  function perbaruiTombol(el) {
    el.textContent = aktif ? "🔊" : "🔇";
    el.title = aktif ? "Suara menyala (klik untuk mematikan)" : "Suara mati (klik untuk menyalakan)";
    el.setAttribute("aria-label", el.title);
  }
  window.Suara = Suara;
})();
