/* =====================================================================
 * LAPISAN PENYIMPANAN (DATABASE) — Detektif AI
 * ---------------------------------------------------------------------
 * Semua akses database lewat objek window.DB, sehingga Mesin Permainan
 * dan Mode Kelas tidak bergantung langsung pada Firebase.
 *
 *   DB.siap            → Promise, selesai saat koneksi diketahui
 *   DB.mode            → "firebase" | "lokal" | "offline"
 *   DB.baca(path)      → Promise<nilai>
 *   DB.tulis(path, v)  → Promise
 *   DB.perbarui(path, objek) → Promise (update sebagian)
 *   DB.tambah(path, v) → Promise<kunci baru>
 *   DB.hapus(path)     → Promise
 *   DB.dengar(path, cb)→ fungsi untuk berhenti mendengar
 *
 * Backend:
 *   - firebase : Firebase Realtime Database (antar-perangkat, untuk kelas)
 *   - lokal    : localStorage + event antar-tab (uji coba di satu browser,
 *                aktif dengan menambahkan ?db=lokal di alamat)
 *   - offline  : database tidak tersedia; game tetap jalan seperti biasa
 * ===================================================================== */
(function () {
  "use strict";
  const BATAS_TUNGGU = 7000; // ms menunggu koneksi Firebase

  const paksaLokal = /[?&]db=lokal\b/.test(location.search);
  const pecah = (p) => String(p || "").split("/").filter(Boolean);
  const kunciAcak = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const salin = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

  /* ---------------- Backend LOKAL (uji coba multi-tab) ---------------- */
  function backendLokal() {
    const K = "detektifAI_dbLokal";
    const pendengar = new Set();
    const ambilPohon = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch (e) { return {}; } };
    const ambil = (pohon, path) => pecah(path).reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), pohon);
    const simpanPohon = (p) => { localStorage.setItem(K, JSON.stringify(p)); beritahu(); };
    function pasang(path, v) {
      const pohon = ambilPohon(); const bag = pecah(path);
      if (!bag.length) { simpanPohon(v || {}); return; }
      let o = pohon;
      bag.slice(0, -1).forEach((k) => { if (!o[k] || typeof o[k] !== "object") o[k] = {}; o = o[k]; });
      if (v === null || v === undefined) delete o[bag[bag.length - 1]]; else o[bag[bag.length - 1]] = salin(v);
      simpanPohon(pohon);
    }
    function beritahu() { pendengar.forEach((l) => l()); }
    window.addEventListener("storage", (e) => { if (e.key === K) beritahu(); });
    return {
      mode: "lokal",
      baca: async (p) => salin(ambil(ambilPohon(), p)) ?? null,
      tulis: async (p, v) => pasang(p, v),
      perbarui: async (p, obj) => { Object.entries(obj).forEach(([k, v]) => pasang(pecah(p).concat(pecah(k)).join("/"), v)); },
      tambah: async (p, v) => { const k = kunciAcak(); pasang(p + "/" + k, v); return k; },
      hapus: async (p) => pasang(p, null),
      tambahAngka: async (p, peta) => {
        Object.entries(peta).forEach(([k, d]) => {
          const jalur = pecah(p).concat(pecah(k)).join("/");
          pasang(jalur, (Number(ambil(ambilPohon(), jalur)) || 0) + d);
        });
      },
      dengar(p, cb) {
        let terakhir;
        const l = () => { const v = JSON.stringify(ambil(ambilPohon(), p) ?? null); if (v !== terakhir) { terakhir = v; cb(JSON.parse(v)); } };
        pendengar.add(l); l();
        return () => pendengar.delete(l);
      }
    };
  }

  /* ---------------- Backend FIREBASE ---------------- */
  function backendFirebase(db) {
    return {
      mode: "firebase",
      baca: (p) => db.ref(p).once("value").then((s) => s.val()),
      tulis: (p, v) => db.ref(p).set(salin(v)),
      perbarui: (p, obj) => db.ref(p).update(salin(obj)),
      tambah: (p, v) => { const r = db.ref(p).push(); return r.set(salin(v)).then(() => r.key); },
      hapus: (p) => db.ref(p).remove(),
      /** Tambah beberapa angka sekaligus secara atomik (aman bila banyak perangkat menulis bersamaan) */
      tambahAngka: (p, peta) => db.ref(p).update(Object.fromEntries(Object.entries(peta).map(([k, d]) => [k, firebase.database.ServerValue.increment(d)]))),
      dengar(p, cb) {
        const r = db.ref(p);
        const f = (s) => cb(s.val());
        r.on("value", f);
        return () => r.off("value", f);
      }
    };
  }

  /* ---------------- Backend OFFLINE ---------------- */
  const tolak = () => Promise.reject(new Error("Database tidak tersedia"));
  const backendOffline = { mode: "offline", baca: tolak, tulis: tolak, perbarui: tolak, tambah: tolak, hapus: tolak, tambahAngka: tolak, dengar: () => () => {} };

  /* ---------------- Inisialisasi ---------------- */
  const DB = { mode: "menghubungkan", galat: null };
  function pakai(b) { Object.assign(DB, b); }

  DB.siap = new Promise((selesai) => {
    if (paksaLokal) { pakai(backendLokal()); selesai(DB.mode); return; }
    if (!window.firebase || !window.KONFIG_FIREBASE) {
      DB.galat = "SDK Firebase tidak termuat (cek koneksi internet).";
      pakai(backendOffline); selesai(DB.mode); return;
    }
    let beres = false;
    cariURL(window.KONFIG_FIREBASE).then((hasil) => {
      if (!hasil.url) {
        DB.galat = hasil.pesan; pakai(backendOffline); selesai(DB.mode); return;
      }
      sambung({ ...window.KONFIG_FIREBASE, databaseURL: hasil.url });
    });
    function sambung(konfig) {
    try {
      DB.url = konfig.databaseURL;
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(konfig);
      const db = app.database();
      const t = setTimeout(() => {
        if (beres) return; beres = true;
        DB.galat = "Tidak bisa terhubung ke Firebase dalam " + BATAS_TUNGGU / 1000 + " detik (" + konfig.databaseURL + "). Periksa internet dan pastikan Realtime Database sudah dibuat.";
        pakai(backendOffline); selesai(DB.mode);
      }, BATAS_TUNGGU);
      db.ref(".info/connected").on("value", (s) => {
        if (s.val() === true && !beres) { beres = true; clearTimeout(t); pakai(backendFirebase(db)); selesai(DB.mode); }
      });
    } catch (e) {
      DB.galat = "Gagal memulai Firebase: " + e.message;
      pakai(backendOffline); selesai(DB.mode);
    }
    }
  });

  /**
   * Cari alamat Realtime Database yang benar. Alamat bergantung pada lokasi
   * database yang dipilih saat dibuat, jadi semua kemungkinan dicoba.
   *   200 → database ada & bisa dibaca;  401/403 → database ada tapi aturan menolak
   *   404 → tidak ada database di alamat itu
   */
  async function cariURL(k) {
    const id = k.projectId;
    const calon = [...new Set([
      k.databaseURL,
      `https://${id}-default-rtdb.asia-southeast1.firebasedatabase.app`,
      `https://${id}-default-rtdb.firebaseio.com`,
      `https://${id}-default-rtdb.europe-west1.firebasedatabase.app`,
      `https://${id}.firebaseio.com`
    ].filter(Boolean).map((u) => u.replace(/\/+$/, "")))];
    const uji = (u) => {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      return fetch(u + "/.json?shallow=true", { signal: ctrl.signal, cache: "no-store" })
        .then((r) => ({ u, status: r.status }))
        .catch(() => ({ u, status: 0 }))
        .finally(() => clearTimeout(t));
    };
    const hasil = await Promise.all(calon.map(uji));
    const ada = hasil.find((h) => h.status === 200) || hasil.find((h) => h.status === 401 || h.status === 403);
    if (ada && ada.status === 200) return { url: ada.u };
    if (ada) return { url: null, pesan: "Database ditemukan, tetapi aturan keamanannya menolak akses. Buka Firebase Console → Realtime Database → Rules, lalu salin isi database.rules.json dan klik Publish." };
    if (hasil.every((h) => h.status === 0)) return { url: k.databaseURL, pesan: "" };   // jaringan memblokir uji, coba langsung lewat SDK
    return { url: null, pesan: "Realtime Database belum dibuat di proyek Firebase \"" + id + "\". Buka Firebase Console → Build → Realtime Database → Create Database (lokasi Singapore, Start in test mode)." };
  }

  DB.daring = () => DB.mode === "firebase" || DB.mode === "lokal";
  DB.kunciAman = (s) => String(s).replace(/[.#$\[\]\/]/g, "_");
  window.DB = DB;
})();
