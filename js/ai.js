/* =====================================================================
 * MODUL AI — DICE (Detective Investigation & Clue Exploration)
 * ---------------------------------------------------------------------
 * Berisi seluruh "kecerdasan" permainan:
 *   1. Pemilih Pertanyaan  (heuristik information gain / pembagian seimbang)
 *   2. Pembaru Skor        (certainty factor jawaban saksi)
 *   3. Pengambil Keputusan (kapan menebak, benda mana yang ditebak)
 *   4. Pencatat Penjelasan (MENGAPA bertanya, BAGAIMANA menyimpulkan)
 *   5. Modul Belajar       (benda baru & koreksi, dengan verifikasi)
 *
 * Modul ini TIDAK PERNAH menerima jawaban rahasia pemain. Ia hanya
 * menerima: daftar kandidat, daftar atribut, dan jawaban per pertanyaan.
 * ===================================================================== */

(function () {
  "use strict";

  /* ---------- Konfigurasi aturan (bisa diubah tanpa menyentuh logika) ---------- */
  const ATURAN = {
    nilaiJawaban: { ya: 1, mungkin: 0.5, tidak_tahu: 0, mungkin_tidak: -0.5, tidak: -1 },
    labelJawaban: { ya: "Ya", mungkin: "Mungkin", tidak_tahu: "Tidak Tahu", mungkin_tidak: "Mungkin Tidak", tidak: "Tidak" },
    batasKontradiksi: 3,       // benda dicoret jika bertentangan dengan 3 jawaban tegas (tahan terhadap saksi yang keliru)
    minPertanyaan: 3,          // jangan menebak sebelum 3 pertanyaan (kecuali sisa 1 kandidat)
    maksTebakan: 3,            // maksimal tebakan per ronde
    batasPertanyaan: { mudah: 20, normal: 15, sulit: 10 },
    ambangVerifikasi: 3,       // benda baru aktif setelah diajarkan 3 sesi berbeda
    ambangTegasVoting: 0.8,    // Mode Kelas: voting dianggap "tegas" jika |rata-rata| ≥ 0,8 (≈ 90% sepakat)
    // --- Pembelajaran otomatis (Bayesian) ---
    priorYakin: 0.95,          // keyakinan awal pada data pakar (kb.js): P(ya) = 0,95 bila benar, 0,05 bila salah
    bobotPakar: 4,             // data pakar setara 4 pengamatan; pengalaman pemain menggeser keyakinan setelah cukup data
    batasYakin: [0.03, 0.97],  // keyakinan tidak pernah mutlak 0 atau 1
    beta: 1.5,                 // ketajaman bobot kandidat saat menghitung entropi
    minDataRagu: 5,            // minimal data sebelum keraguan sebuah pertanyaan diperhitungkan
    dendaRagu: 0.6,            // pertanyaan yang sering dijawab ragu nilainya dikurangi hingga 60%
    ambangBertentangan: -0.5,  // nilai × harapan ≤ −0,5 dihitung sebagai bertentangan
    salahSaksi: 0.05,          // perkiraan peluang saksi keliru menjawab (model ketidakpastian)
    ambangPosterior: 0.9       // AI menuduh bila peluang posterior kandidat teratas ≥ 90%
  };

  const persen = (x) => Math.round(x * 100) + "%";

  /* =================================================================== */
  class ModulAI {
    constructor(daftarAtribut) {
      this.atribut = daftarAtribut;
      this.peta = Object.fromEntries(daftarAtribut.map((a) => [a.id, a]));
    }

    /** Memulai ronde baru. kandidat: [{id,nama,ikon,benar:[...]}] */
    mulaiRonde(kandidat, opsi = {}) {
      this.kandidat = kandidat.map((b) => ({ ...b, set: new Set(b.benar) }));
      this.pengalaman = opsi.pengalaman || {};   // {bendaId: {atributId: [ya, tidak]}}
      this.keraguan = opsi.keraguan || {};       // {atributId: [jumlahRagu, jumlahJawaban]}
      this.cacheP = {};
      this.batas = ATURAN.batasPertanyaan[opsi.kesulitan || "normal"];
      this.modePembanding = !!opsi.modePembanding;
      this.acak = opsi.acak || Math.random;
      this.skor = {}; this.kontra = {};
      this.kandidat.forEach((b) => { this.skor[b.id] = 0; this.kontra[b.id] = 0; });
      this.ditolak = new Set();       // tebakan yang sudah dinyatakan salah
      this.riwayat = [];              // [{atributId, jawaban, nilai, aktifSebelum, aktifSesudah, alasan}]
      this.jumlahTebakan = 0;
      this.pertanyaanAktif = null;
      this.alasanTerakhir = "";
      this.tebakanTerakhir = null;
    }

    nilaiAtribut(benda, atributId) { return this.peluang(benda, atributId) >= 0.5; }
    nilaiPakar(benda, atributId) { return benda.set.has(atributId); }

    /**
     * PELUANG P(jawaban "ya" | benda, atribut) — inti pembelajaran.
     * Awalnya dari data pakar (kb.js), lalu diperbarui pengalaman bermain:
     *   P = (prior × K + jumlahYa) / (K + jumlahYa + jumlahTidak)
     * K = bobotPakar. Semakin banyak pemain menjawab berbeda dari data pakar,
     * semakin jauh keyakinan AI bergeser (Bayesian, distribusi Beta).
     */
    peluang(benda, atributId) {
      const k = benda.id + "|" + atributId;
      if (k in this.cacheP) return this.cacheP[k];
      const prior = this.nilaiPakar(benda, atributId) ? ATURAN.priorYakin : 1 - ATURAN.priorYakin;
      const e = (this.pengalaman[benda.id] || {})[atributId];
      const K = ATURAN.bobotPakar;
      let p = e ? (prior * K + (e[0] || 0)) / (K + (e[0] || 0) + (e[1] || 0)) : prior;
      p = Math.min(ATURAN.batasYakin[1], Math.max(ATURAN.batasYakin[0], p));
      return (this.cacheP[k] = p);
    }
    /** Harapan nilai jawaban saksi untuk benda ini: −1 (pasti tidak) … +1 (pasti ya) */
    harapan(benda, atributId) { return 2 * this.peluang(benda, atributId) - 1; }
    /** Seberapa sering pertanyaan ini dijawab ragu oleh pemain (0..1) */
    tingkatRagu(atributId) {
      const r = this.keraguan[atributId];
      return r && (r[1] || 0) >= ATURAN.minDataRagu ? (r[0] || 0) / r[1] : 0;
    }

    /** Kandidat yang belum dicoret dan belum ditolak */
    aktif() {
      return this.kandidat.filter((b) => this.kontra[b.id] < ATURAN.batasKontradiksi && !this.ditolak.has(b.id));
    }

    /**
     * Kecocokan = (skor + W) / 2W, rentang 0..1, dengan W = Σ|nilai jawaban|.
     * Untuk jawaban Ya/Tidak penuh, W = n (jumlah pertanyaan). Jawaban "Tidak Tahu"
     * (nilai 0) tidak memengaruhi kecocokan, dan jawaban ragu/voting ditimbang sesuai keyakinannya.
     */
    kecocokan(id) {
      const W = this.riwayat.reduce((t, r) => t + Math.abs(r.nilai), 0);
      if (W === 0) return 0.5;
      return (this.skor[id] + W) / (2 * W);
    }

    /**
     * PELUANG POSTERIOR (teorema Bayes) tiap kandidat yang belum ditolak.
     * Kemungkinan satu jawaban bernilai x (−1..+1) untuk benda b:
     *   L = 0,5 + 0,5 · x · (2·P(ya|b) − 1) · (1 − 2ε),  ε = peluang saksi keliru
     * Posterior ∝ Π L (prior seragam). Jawaban "Tidak Tahu" (x = 0) netral.
     */
    posterior() {
      if (this._post && this._post.n === this.riwayat.length && this._post.d === this.ditolak.size) return this._post.v;
      const calon = this.kandidat.filter((b) => !this.ditolak.has(b.id));
      const f = 1 - 2 * ATURAN.salahSaksi;
      const logL = calon.map((b) => this.riwayat.reduce((t, r) =>
        t + Math.log(Math.max(1e-6, 0.5 + 0.5 * r.nilai * this.harapan(b, r.atributId) * f)), 0));
      const maks = Math.max(...logL);
      const w = logL.map((x) => Math.exp(x - maks)), W = w.reduce((a, b) => a + b, 0);
      const v = Object.fromEntries(calon.map((b, i) => [b.id, w[i] / W]));
      this._post = { n: this.riwayat.length, d: this.ditolak.size, v };
      return v;
    }

    /** Urutan kecurigaan (hanya yang belum ditolak) */
    peringkat() {
      return this.kandidat
        .filter((b) => !this.ditolak.has(b.id))
        .map((b) => ({ benda: b, kecocokan: this.kecocokan(b.id), posterior: this.posterior()[b.id] || 0, dicoret: this.kontra[b.id] >= ATURAN.batasKontradiksi }))
        .sort((x, y) => (x.dicoret - y.dicoret) || (y.posterior - x.posterior) || (y.kecocokan - x.kecocokan));
    }

    /* ------------------- 1. PEMILIH PERTANYAAN ------------------- */
    pilihPertanyaan() {
      const sudah = new Set(this.riwayat.map((r) => r.atributId));
      const belum = this.atribut.filter((a) => !sudah.has(a.id));
      if (belum.length === 0) return null;
      const aktif = this.aktif();
      const N = aktif.length;

      if (this.modePembanding) {
        const a = belum[Math.floor(this.acak() * belum.length)];
        const t = aktif.filter((b) => this.nilaiAtribut(b, a.id)).length;
        this.alasanTerakhir = `MODE PEMBANDING: pertanyaan dipilih secara ACAK tanpa heuristik. ` +
          `Dari ${N} kandidat aktif, ${t} bernilai "ya" dan ${N - t} "tidak" untuk pertanyaan ini.`;
        return a;
      }

      /*
       * INFORMATION GAIN: pilih pertanyaan yang paling mengurangi ketidakpastian.
       * Bobot kandidat w = peluang posterior. Untuk tiap atribut a:
       *   P(ya) = Σ w·p(a) / Σ w
       *   IG(a) = H(w) − [P(ya)·H(w | ya) + P(tidak)·H(w | tidak)]   (dalam bit)
       * lalu dikurangi bila pertanyaan itu sering dijawab ragu oleh pemain.
       */
      const sumber = N > 0 ? aktif : this.kandidat.filter((b) => !this.ditolak.has(b.id));
      const post = this.posterior();
      const w = sumber.map((b) => post[b.id] || 0);
      const H = (arr) => { const t = arr.reduce((a, b) => a + b, 0); if (t <= 0) return 0; return -arr.reduce((h, x) => (x > 0 ? h + (x / t) * Math.log2(x / t) : h), 0); };
      const H0 = H(w);
      const nilai = belum.map((a) => {
        const ps = sumber.map((b) => this.peluang(b, a.id));
        const wy = w.map((x, i) => x * ps[i]), wt = w.map((x, i) => x * (1 - ps[i]));
        const Wy = wy.reduce((x, y) => x + y, 0), Wt = wt.reduce((x, y) => x + y, 0), Wa = Wy + Wt;
        const py = Wa ? Wy / Wa : 0.5;
        const ig = Math.max(0, H0 - (py * H(wy) + (1 - py) * H(wt)));
        const ragu = this.tingkatRagu(a.id);
        const t = sumber.filter((b, i) => ps[i] >= 0.5).length;
        return { a, t, py, ig, ragu, nilai: ig * (1 - ATURAN.dendaRagu * ragu) + this.acak() * 1e-6 };
      }).sort((x, y) => y.nilai - x.nilai);
      const pilih = nilai[0], cadangan = nilai[1];

      this.alasanTerakhir =
        `Dari ${sumber.length} kandidat aktif, ${pilih.t} bernilai "ya" dan ${sumber.length - pilih.t} bernilai "tidak" ` +
        `untuk pertanyaan ini (perkiraan peluang jawaban "ya" ${persen(pilih.py)}). ` +
        `Pertanyaan ini memberi informasi terbesar: ketidakpastian turun sekitar ${pilih.ig.toFixed(2)} bit dari ${H0.toFixed(2)} bit.` +
        (pilih.ragu > 0 ? ` Pemain menjawab ragu pada ${persen(pilih.ragu)} pertanyaan ini sebelumnya, dan itu sudah diperhitungkan.` : "") +
        (cadangan ? ` Pilihan berikutnya adalah "${cadangan.a.tanya}" (${cadangan.ig.toFixed(2)} bit${cadangan.ragu > 0.25 ? `, sering dijawab ragu` : ""}).` : "");
      return pilih.a;
    }

    /* ------------------- 2. PEMBARU SKOR ------------------- */
    /**
     * jawaban: kode jawaban satu saksi ("ya", "mungkin", ...) ATAU angka -1..+1
     * hasil voting kelas (rata-rata certainty factor seluruh suara).
     */
    kirimJawaban(atributId, jawaban) {
      const voting = typeof jawaban === "number";
      const nilai = voting ? Math.max(-1, Math.min(1, jawaban)) : ATURAN.nilaiJawaban[jawaban];
      const aktifSebelum = this.aktif().length;
      // Jawaban tegas: Ya/Tidak penuh, atau konsensus voting yang sangat kuat
      const tegas = voting ? Math.abs(nilai) >= ATURAN.ambangTegasVoting : Math.abs(nilai) === 1;
      this.kandidat.forEach((b) => {
        // v = harapan jawaban untuk benda ini (−1..+1), hasil data pakar + pengalaman
        const v = this.harapan(b, atributId);
        this.skor[b.id] += nilai * v;
        if (tegas && nilai * v <= ATURAN.ambangBertentangan) this.kontra[b.id] += 1;
      });
      this.riwayat.push({
        atributId, jawaban, nilai, aktifSebelum,
        label: voting ? `Voting ${nilai >= 0 ? "+" : ""}${nilai.toFixed(2)}` : ATURAN.labelJawaban[jawaban],
        aktifSesudah: this.aktif().length,
        alasan: this.alasanTerakhir
      });
      this.pertanyaanAktif = null;
    }

    /* ------------------- 3. PENGAMBIL KEPUTUSAN ------------------- */
    /** Mengembalikan langkah berikut: {jenis:'tanya', atribut} | {jenis:'tebak', ...} | {jenis:'menyerah'} */
    langkah() {
      if (this.jumlahTebakan >= ATURAN.maksTebakan) return { jenis: "menyerah", alasan: `Batas ${ATURAN.maksTebakan} tebakan habis.` };
      const n = this.riwayat.length;
      const aktif = this.aktif();
      const urut = this.peringkat();
      if (urut.length === 0) return { jenis: "menyerah", alasan: "Tidak ada kandidat tersisa." };

      // Kandidat diurutkan menurut peluang posterior (Bayes)
      const post = this.posterior();
      const urutP = [...urut].sort((x, y) => y.posterior - x.posterior);
      const top = urutP[0], kedua = urutP[1];
      const habis = n >= this.batas;
      const tanpaPertanyaan = this.atribut.length === n;

      let alasan = null;
      if (n >= ATURAN.minPertanyaan && top.posterior >= ATURAN.ambangPosterior)
        alasan = `Peluang ${top.benda.nama} menurut teorema Bayes ${persen(top.posterior)} (≥ ${persen(ATURAN.ambangPosterior)}), kecocokan ${persen(top.kecocokan)}. Kandidat terkuat berikutnya ${kedua ? kedua.benda.nama + " hanya " + persen(kedua.posterior) : "tidak ada"}.`;
      else if (aktif.length === 1 && aktif[0].id === top.benda.id) alasan = `Hanya tersisa 1 kandidat aktif: ${top.benda.nama} (peluang ${persen(top.posterior)}).`;
      else if (aktif.length === 0) alasan = `Semua kandidat bertentangan dengan minimal ${ATURAN.batasKontradiksi} jawaban tegas, jadi saya memilih peluang tertinggi (${persen(top.posterior)}).`;
      else if (habis || tanpaPertanyaan) alasan = `Batas ${this.batas} pertanyaan habis, jadi saya menuduh kandidat dengan peluang tertinggi (${persen(top.posterior)}).`;

      if (alasan) {
        this.jumlahTebakan += 1;
        this.tebakanTerakhir = { benda: top.benda, kecocokan: top.kecocokan, posterior: top.posterior, alasan, keKe: this.jumlahTebakan };
        return { jenis: "tebak", ...this.tebakanTerakhir };
      }
      const a = this.pilihPertanyaan();
      if (!a) {
        this.jumlahTebakan += 1;
        this.tebakanTerakhir = { benda: top.benda, kecocokan: top.kecocokan, alasan: "Semua pertanyaan sudah diajukan.", keKe: this.jumlahTebakan };
        return { jenis: "tebak", ...this.tebakanTerakhir };
      }
      this.pertanyaanAktif = a;
      return { jenis: "tanya", atribut: a, alasan: this.alasanTerakhir, ke: n + 1, batas: this.batas };
    }

    tolakTebakan(id) { this.ditolak.add(id); }

    /* ------------------- 4. PENCATAT PENJELASAN ------------------- */
    ambilPenjelasan(jumlahTeratas = 5) {
      const urut = this.peringkat();
      return {
        alasanPertanyaan: this.alasanTerakhir,
        kecurigaan: urut.filter((x) => !x.dicoret).slice(0, jumlahTeratas)
          .map((x) => ({ id: x.benda.id, nama: x.benda.nama, ikon: x.benda.ikon, svg: x.benda.svg, kecocokan: x.kecocokan, posterior: x.posterior })),
        jumlahAktif: this.aktif().length,
        jumlahDicoret: this.kandidat.length - this.aktif().length,
        status: Object.fromEntries(this.kandidat.map((b) => [b.id,
          this.ditolak.has(b.id) ? "ditolak" : this.kontra[b.id] >= ATURAN.batasKontradiksi ? "dicoret" : this.kontra[b.id] === 1 ? "curiga_turun" : "aktif"]))
      };
    }

    /** Rantai deduksi: bagaimana setiap jawaban memengaruhi satu benda */
    rantaiDeduksi(bendaId) {
      const b = this.kandidat.find((x) => x.id === bendaId);
      if (!b) return [];
      return this.riwayat.map((r) => {
        const p = this.peluang(b, r.atributId);
        const pakar = this.nilaiPakar(b, r.atributId);
        const dipelajari = Math.abs(p - (pakar ? ATURAN.priorYakin : 1 - ATURAN.priorYakin)) >= 0.1;
        const kontribusi = Math.round(r.nilai * (2 * p - 1) * 100) / 100;
        return {
          atribut: this.peta[r.atributId],
          jawaban: r.label,
          nilaiBenda: (p >= 0.5 ? "Ya" : "Tidak") + ` (${persen(p >= 0.5 ? p : 1 - p)})` + (dipelajari ? " · dipelajari" : ""),
          peluang: p, dipelajari,
          kontribusi,
          status: kontribusi > 0.05 ? "cocok" : kontribusi < -0.05 ? "bertentangan" : "netral",
          aktifSebelum: r.aktifSebelum, aktifSesudah: r.aktifSesudah
        };
      });
    }
  }

  /* =================================================================== */
  /*  5. MODUL BELAJAR — benda baru & koreksi atribut, dengan verifikasi   */
  /*  Disimpan di localStorage browser (tanpa login/akun).                */
  /* =================================================================== */
  const KUNCI = "detektifAI_pembelajaran_v1";

  class ModulBelajar {
    constructor() { this.data = this.muat(); }

    muat() {
      try { return JSON.parse(localStorage.getItem(KUNCI)) || { bendaBaru: [], koreksi: [] }; }
      catch (e) { return { bendaBaru: [], koreksi: [] }; }
    }
    simpan() {
      try { localStorage.setItem(KUNCI, JSON.stringify(this.data)); } catch (e) { /* abaikan */ }
      if (typeof this.onUbah === "function") this.onUbah(this.data);   // sinkron ke database (jika ada)
    }

    /** Gabungkan data pembelajaran dari database bersama dengan data lokal */
    gabung(remote) {
      if (!remote) return;
      const kunciB = (e) => e.kasusId + "|" + e.id;
      const kunciK = (e) => e.bendaId + "|" + e.atributId + "|" + e.nilaiBaru;
      const satukan = (lokal, jauh, kunci, gabungEntri) => {
        const peta = new Map(lokal.map((e) => [kunci(e), e]));
        (jauh || []).forEach((r) => {
          const l = peta.get(kunci(r));
          peta.set(kunci(r), l ? gabungEntri(l, r) : r);
        });
        return [...peta.values()];
      };
      const sesiGabung = (a, b) => [...new Set([...(a || []), ...(b || [])])];
      const statusGabung = (a, b) => (a === "ditolak" || b === "ditolak") ? "ditolak" : (a === "aktif" || b === "aktif") ? "aktif" : "menunggu";
      const normal = (e) => ({ ...e, sesi: e.sesi || [], suara: e.suara || {} });
      this.data.bendaBaru = satukan(this.data.bendaBaru, Object.values(remote.bendaBaru || {}).map(normal), kunciB, (l, r) => {
        const suara = { ...(r.suara || {}) };
        Object.entries(l.suara || {}).forEach(([a, s]) => {
          const t = suara[a] || { ya: 0, tidak: 0 };
          suara[a] = { ya: Math.max(t.ya, s.ya), tidak: Math.max(t.tidak, s.tidak) };
        });
        return { ...r, suara, sesi: sesiGabung(l.sesi, r.sesi), status: statusGabung(l.status, r.status) };
      });
      this.data.koreksi = satukan(this.data.koreksi, Object.values(remote.koreksi || {}).map(normal), kunciK,
        (l, r) => ({ ...r, sesi: sesiGabung(l.sesi, r.sesi), status: statusGabung(l.status, r.status) }));
      this.data.bendaBaru.forEach((e) => { if (e.status === "menunggu" && e.sesi.length >= ATURAN.ambangVerifikasi) e.status = "aktif"; });
      this.data.koreksi.forEach((e) => { if (e.status === "menunggu" && e.sesi.length >= ATURAN.ambangVerifikasi) e.status = "aktif"; });
      try { localStorage.setItem(KUNCI, JSON.stringify(this.data)); } catch (e) { /* abaikan */ }
    }

    static idDari(nama) { return "baru_" + nama.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_"); }

    /** Pemain mengajarkan benda baru. nilai: {atributId: true/false} */
    ajarkanBendaBaru(kasusId, nama, nilai, sesi) {
      const id = ModulBelajar.idDari(nama);
      let e = this.data.bendaBaru.find((x) => x.id === id && x.kasusId === kasusId);
      if (!e) {
        e = { id, kasusId, nama: nama.trim(), ikon: "❓", suara: {}, sesi: [], status: "menunggu", dibuat: new Date().toISOString() };
        this.data.bendaBaru.push(e);
      }
      // Simpan suara per atribut (voting antar sesi)
      Object.entries(nilai).forEach(([a, v]) => {
        e.suara[a] = e.suara[a] || { ya: 0, tidak: 0 };
        e.suara[a][v ? "ya" : "tidak"] += 1;
      });
      if (!e.sesi.includes(sesi)) e.sesi.push(sesi);
      if (e.status === "menunggu" && e.sesi.length >= ATURAN.ambangVerifikasi) e.status = "aktif";
      this.simpan();
      return e;
    }

    /** Pemain mengusulkan koreksi nilai atribut benda yang sudah ada */
    ajukanKoreksi(bendaId, namaBenda, atributId, nilaiBaru, sesi) {
      let e = this.data.koreksi.find((x) => x.bendaId === bendaId && x.atributId === atributId && x.nilaiBaru === nilaiBaru);
      if (!e) {
        e = { bendaId, namaBenda, atributId, nilaiBaru, sesi: [], status: "menunggu", dibuat: new Date().toISOString() };
        this.data.koreksi.push(e);
      }
      if (!e.sesi.includes(sesi)) e.sesi.push(sesi);
      if (e.status === "menunggu" && e.sesi.length >= ATURAN.ambangVerifikasi) e.status = "aktif";
      this.simpan();
      return e;
    }

    /* ---------- PENGALAMAN OTOMATIS (dipelajari dari setiap ronde) ---------- */
    static KUNCI_PENGALAMAN = "detektifAI_pengalaman_v1";
    muatPengalaman() {
      try { return JSON.parse(localStorage.getItem(ModulBelajar.KUNCI_PENGALAMAN)) || { benda: {}, ragu: {}, ronde: 0 }; }
      catch (e) { return { benda: {}, ragu: {}, ronde: 0 }; }
    }
    get pengalaman() { if (!this._p) this._p = this.muatPengalaman(); return this._p; }
    setPengalaman(p) { this._p = { benda: p.benda || {}, ragu: p.ragu || {}, ronde: p.ronde || 0 }; this.simpanPengalaman(); }
    simpanPengalaman() { try { localStorage.setItem(ModulBelajar.KUNCI_PENGALAMAN, JSON.stringify(this.pengalaman)); } catch (e) { /* abaikan */ } }

    /**
     * Catat satu ronde yang barang buktinya diketahui. Setiap jawaban menjadi
     * bukti untuk pasangan (benda, atribut): nilai positif menambah "ya",
     * nilai negatif menambah "tidak", sebanding dengan keyakinan jawaban.
     * Mengembalikan perubahan (delta) agar bisa dijumlahkan di database bersama.
     */
    catatRonde(bendaId, riwayat) {
      const P = this.pengalaman, delta = { benda: {}, ragu: {} };
      P.benda[bendaId] = P.benda[bendaId] || {};
      riwayat.forEach((r) => {
        const v = r.nilai;
        const ya = Math.max(0, v), tidak = Math.max(0, -v);
        const e0 = P.benda[bendaId][r.atributId] || {};   // dari Firebase bisa berupa objek {0:..,1:..}
        const e = [+(((e0[0] || 0) + ya).toFixed(3)), +(((e0[1] || 0) + tidak).toFixed(3))];
        P.benda[bendaId][r.atributId] = e;
        if (ya || tidak) delta.benda[`${bendaId}/${r.atributId}`] = [ya, tidak];
        const g0 = P.ragu[r.atributId] || {};
        const ragu = 1 - Math.abs(v);
        const g = [+(((g0[0] || 0) + ragu).toFixed(3)), (g0[1] || 0) + 1];
        P.ragu[r.atributId] = g;
        delta.ragu[r.atributId] = [ragu, 1];
      });
      P.ronde = (P.ronde || 0) + 1;
      this.simpanPengalaman();
      return delta;
    }
    lupakanPengalaman() { this._p = { benda: {}, ragu: {}, ronde: 0 }; this.simpanPengalaman(); }

    setujui(jenis, indeks) { this.data[jenis][indeks].status = "aktif"; this.simpan(); }
    tolak(jenis, indeks) { this.data[jenis][indeks].status = "ditolak"; this.simpan(); }
    hapusSemua() { this.data = { bendaBaru: [], koreksi: [] }; this.simpan(); }

    /** Gabungkan basis pengetahuan statis + pembelajaran yang sudah terverifikasi */
    terapkan(daftarBenda, kasusIds) {
      const hasil = daftarBenda.map((b) => {
        const kor = this.data.koreksi.filter((k) => k.bendaId === b.id && k.status === "aktif");
        if (!kor.length) return b;
        const set = new Set(b.benar);
        kor.forEach((k) => (k.nilaiBaru ? set.add(k.atributId) : set.delete(k.atributId)));
        return { ...b, benar: [...set], dikoreksi: true };
      });
      this.data.bendaBaru
        .filter((e) => e.status === "aktif" && kasusIds.includes(e.kasusId))
        .forEach((e) => {
          const benar = Object.entries(e.suara || {}).filter(([, s]) => s.ya > s.tidak).map(([a]) => a);
          hasil.push({ id: e.id, nama: e.nama, ikon: e.ikon, benar, dipelajari: true });
        });
      return hasil;
    }
  }

  window.ModulAI = ModulAI;
  window.ModulBelajar = ModulBelajar;
  window.ATURAN_AI = ATURAN;
})();
