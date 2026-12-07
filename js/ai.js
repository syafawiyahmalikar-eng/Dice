/* =====================================================================
 * MODUL AI — Detektif AI: Lacak Barang Bukti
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
    ambangKecocokan: 0.85,     // kecocokan minimal untuk menebak
    ambangSelisih: 0.15,       // selisih minimal dengan urutan ke-2
    batasKontradiksi: 2,       // benda dicoret jika bertentangan dengan 2 jawaban tegas
    minPertanyaan: 3,          // jangan menebak sebelum 3 pertanyaan (kecuali sisa 1 kandidat)
    maksTebakan: 3,            // maksimal tebakan per ronde
    batasPertanyaan: { mudah: 20, normal: 15, sulit: 10 },
    ambangVerifikasi: 3,       // benda baru aktif setelah diajarkan 3 sesi berbeda
    ambangTegasVoting: 0.8     // Mode Kelas: voting dianggap "tegas" jika |rata-rata| ≥ 0,8 (≈ 90% sepakat)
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

    nilaiAtribut(benda, atributId) { return benda.set.has(atributId); }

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

    /** Urutan kecurigaan (hanya yang belum ditolak) */
    peringkat() {
      return this.kandidat
        .filter((b) => !this.ditolak.has(b.id))
        .map((b) => ({ benda: b, kecocokan: this.kecocokan(b.id), dicoret: this.kontra[b.id] >= ATURAN.batasKontradiksi }))
        .sort((x, y) => (x.dicoret - y.dicoret) || (y.kecocokan - x.kecocokan));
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

      // Hitung seberapa seimbang tiap atribut membagi kandidat aktif
      const nilai = belum.map((a) => {
        const t = aktif.filter((b) => this.nilaiAtribut(b, a.id)).length;
        return { a, t, selisih: Math.abs(2 * t - N), informatif: t > 0 && t < N };
      });
      const pool = nilai.some((x) => x.informatif) ? nilai.filter((x) => x.informatif) : nilai;
      const min = Math.min(...pool.map((x) => x.selisih));
      const terbaik = pool.filter((x) => x.selisih === min);
      const pilih = terbaik[Math.floor(this.acak() * terbaik.length)];
      const cadangan = pool.filter((x) => x !== pilih).sort((x, y) => x.selisih - y.selisih)[0];

      this.alasanTerakhir =
        `Dari ${N} kandidat aktif, ${pilih.t} bernilai "ya" dan ${N - pilih.t} bernilai "tidak" ` +
        `untuk pertanyaan ini. Inilah pembagian paling seimbang` +
        (terbaik.length > 1 ? ` (seri dengan ${terbaik.length - 1} pertanyaan lain, dipilih salah satu)` : "") +
        `, sehingga apa pun jawabanmu, sekitar separuh kandidat bisa disingkirkan.` +
        (cadangan ? ` Pilihan berikutnya adalah "${cadangan.a.tanya}" (${cadangan.t} vs ${N - cadangan.t}).` : "");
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
        const v = this.nilaiAtribut(b, atributId) ? 1 : -1;
        this.skor[b.id] += nilai * v;
        if (tegas && nilai * v < 0) this.kontra[b.id] += 1;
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

      const top = urut[0], kedua = urut[1];
      const selisih = kedua ? top.kecocokan - kedua.kecocokan : 1;
      const habis = n >= this.batas;
      const tanpaPertanyaan = this.atribut.length === n;

      let alasan = null;
      if (aktif.length === 1 && !top.dicoret) alasan = `Hanya tersisa 1 kandidat aktif: ${top.benda.nama}.`;
      else if (aktif.length === 0) alasan = `Semua kandidat bertentangan dengan minimal ${ATURAN.batasKontradiksi} jawaban tegas, jadi saya memilih skor tertinggi.`;
      else if (n >= ATURAN.minPertanyaan && top.kecocokan >= ATURAN.ambangKecocokan && selisih >= ATURAN.ambangSelisih)
        alasan = `Kecocokan ${top.benda.nama} ${persen(top.kecocokan)} (≥ ${persen(ATURAN.ambangKecocokan)}) dan unggul ${Math.round(selisih * 100)} poin dari ${kedua ? kedua.benda.nama : "-"} (≥ ${Math.round(ATURAN.ambangSelisih * 100)} poin).`;
      else if (habis || tanpaPertanyaan) alasan = `Batas ${this.batas} pertanyaan habis, jadi saya menuduh kandidat dengan kecocokan tertinggi (${persen(top.kecocokan)}).`;

      if (alasan) {
        this.jumlahTebakan += 1;
        this.tebakanTerakhir = { benda: top.benda, kecocokan: top.kecocokan, alasan, keKe: this.jumlahTebakan };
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
          .map((x) => ({ id: x.benda.id, nama: x.benda.nama, ikon: x.benda.ikon, svg: x.benda.svg, kecocokan: x.kecocokan })),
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
        const v = this.nilaiAtribut(b, r.atributId);
        const kontribusi = r.nilai * (v ? 1 : -1);
        return {
          atribut: this.peta[r.atributId],
          jawaban: r.label,
          nilaiBenda: v ? "Ya" : "Tidak",
          kontribusi,
          status: kontribusi > 0 ? "cocok" : kontribusi < 0 ? "bertentangan" : "netral",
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
