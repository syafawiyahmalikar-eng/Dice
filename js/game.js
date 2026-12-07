/* =====================================================================
 * MESIN PERMAINAN — DICE (Detective Investigation & Clue Exploration)
 * ---------------------------------------------------------------------
 * Mengurus tampilan, alur ronde, skor, statistik, dan penyimpanan.
 * Mesin ini hanya berkomunikasi dengan Modul AI lewat fungsinya:
 *   ai.mulaiRonde(), ai.langkah(), ai.kirimJawaban(), ai.tolakTebakan(),
 *   ai.ambilPenjelasan(), ai.rantaiDeduksi()
 *   belajar.ajarkanBendaBaru(), belajar.ajukanKoreksi(), belajar.terapkan()
 * Jawaban rahasia pemain disimpan DI SINI dan tidak pernah dikirim ke AI.
 * ===================================================================== */

(function () {
  "use strict";

  const KONFIG = {
    pinAdmin: "2005",              // ganti sebelum demo
    jedaBerpikir: 550,             // ms, efek "detektif berpikir"
    kunciStatistik: "detektifAI_statistik_v1",
    kunciPengaturan: "detektifAI_pengaturan_v1"
  };

  const KB = window.BASIS_PENGETAHUAN;
  const ai = new window.ModulAI(KB.atribut);
  const belajar = new window.ModulBelajar();
  const ATURAN = window.ATURAN_AI;
  const LABEL = ATURAN.labelJawaban;

  /* ---------- Util ---------- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const persen = (x) => Math.round(x * 100) + "%";
  /** Ikon benda (SVG) dengan cadangan emoji */
  const ikonB = (b, kelas) => (window.ikonSVG ? window.ikonSVG(b && b.svg, b && b.ikon, kelas) : (b && b.ikon) || "❓");
  const CER = window.CERITA || { warna: {} };
  const warnaKasus = (id) => (CER.warna && CER.warna[id]) || "#c0392b";
  const baca = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  const tulis = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ } };
  const sesiId = (() => {
    try {
      let s = sessionStorage.getItem("detektifAI_sesi");
      if (!s) { s = Math.random().toString(36).slice(2, 10); sessionStorage.setItem("detektifAI_sesi", s); }
      return s;
    } catch (e) { return "sesi_" + Date.now(); }
  })();
  let timerToast;
  function toast(pesan, ms = 2600) {
    const t = $("#toast"); t.textContent = pesan; t.classList.add("tampil");
    clearTimeout(timerToast); timerToast = setTimeout(() => t.classList.remove("tampil"), ms);
  }
  function unduh(nama, isi, tipe = "text/csv") {
    const blob = new Blob([isi], { type: tipe + ";charset=utf-8" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 500);
  }
  const keCSV = (baris) => baris.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");

  /* ---------- State permainan ---------- */
  const S = {
    arsip: false,
    kasusId: null,
    kesulitan: "normal",
    pool: [],
    rahasia: null,       // {id, nama, ikon} atau {baru:true, nama, kasusId}
    jawabanPemain: {},   // atributId -> jawaban
    sibuk: false,
    selesai: false,
    pengaturan: Object.assign({ modePembanding: false, belajar: true }, baca(KONFIG.kunciPengaturan, {}))
  };

  const kasusById = (id) => KB.kasus.find((k) => k.id === id);
  const kasusUntukBenda = (id) => KB.kasus.find((k) => k.benda.some((b) => b.id === id)) ||
    { id: (belajar.data.bendaBaru.find((e) => e.id === id) || {}).kasusId };

  /** Efek suara (aman bila js/suara.js tidak termuat) */
  const S_ = () => window.Suara || { benar() {}, salah() {}, menang() {}, kalah() {}, tuduh() {}, klik() {} };

  /* ---------- Pembelajaran otomatis ---------- */
  /** Opsi pengetahuan untuk Modul AI: pengalaman bermain (jika fitur belajar aktif) */
  function opsiBelajar() {
    if (S.pengaturan.belajar === false) return { pengalaman: {}, keraguan: {} };
    const P = belajar.pengalaman;
    return { pengalaman: P.benda, keraguan: P.ragu };
  }
  /** Rekam satu ronde (barang bukti diketahui) ke pengalaman AI, lokal + database bersama */
  function rekamPengalaman(bendaId, riwayat) {
    if (S.pengaturan.belajar === false || !bendaId || !riwayat || !riwayat.length) return;
    const delta = belajar.catatRonde(bendaId, riwayat);
    if (window.DB && DB.daring()) {
      const peta = { ronde: 1 };
      Object.entries(delta.benda).forEach(([k, [ya, tidak]]) => { if (ya) peta[`benda/${k}/0`] = ya; if (tidak) peta[`benda/${k}/1`] = tidak; });
      Object.entries(delta.ragu).forEach(([a, [r, n]]) => { if (r) peta[`ragu/${a}/0`] = r; peta[`ragu/${a}/1`] = n; });
      DB.tambahAngka("pengalaman", peta).catch((e) => console.warn("Gagal menyimpan pengalaman", e));
    }
  }

  function bangunPool() {
    if (S.arsip) {
      return belajar.terapkan(KB.kasus.flatMap((k) => k.benda), KB.kasus.map((k) => k.id));
    }
    return belajar.terapkan(kasusById(S.kasusId).benda, [S.kasusId]);
  }

  /* =================== NAVIGASI LAYAR =================== */
  /* ---------- Transisi antarlayar (tirai berkas + suara) ---------- */
  const kurangiGerak = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timerTransisi = null;
  function ke(nama) {
    const sekarang = document.querySelector(".layar.aktif");
    const tirai = document.getElementById("tirai");
    if (!tirai || kurangiGerak || !sekarang || sekarang.id === "layar-" + nama) { gantiLayar(nama); return; }
    if (window.Suara && window.Suara.transisi) window.Suara.transisi();
    clearTimeout(timerTransisi);
    tirai.classList.remove("jalan"); void tirai.offsetWidth; tirai.classList.add("jalan");
    const label = { menu: "MARKAS DETEKTIF", pilih: "PILIH BERKAS", cerita: "BERKAS DIBUKA", berkas: "BARANG BUKTI", interogasi: "RUANG INTEROGASI",
      hasil: "LAPORAN KASUS", statistik: "STATISTIK", cara: "CARA BERMAIN", admin: "RUANG ARSIP", "kelas-siap": "MODE KELAS", "kelas-ruang": "RUANG KELAS" }[nama] || "DICE";
    tirai.querySelector(".tirai-label").textContent = label;
    timerTransisi = setTimeout(() => gantiLayar(nama), 330);
    setTimeout(() => tirai.classList.remove("jalan"), 820);
  }
  function gantiLayar(nama) {
    $$(".layar").forEach((l) => l.classList.remove("aktif"));
    $("#layar-" + nama).classList.add("aktif");
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (nama === "pilih") renderPilih();
    if (nama === "statistik") renderStatistik();
    if (nama === "admin") renderAdmin();
    document.dispatchEvent(new CustomEvent("layar", { detail: nama }));
  }
  // Klik lembut untuk tombol & kartu (tombol jawaban punya suara sendiri)
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".btn, .opsi, .kartu-kasus, .kartu-benda, .tautan, .chip-pilih button");
    if (b && !b.closest("[data-ke]") && !b.closest(".sambutan") && !b.disabled && window.Suara && window.Suara.tombol) window.Suara.tombol();
  }, true);
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-ke]");
    if (!t) return;
    if (t.dataset.arsip !== undefined) S.arsip = t.dataset.arsip === "1";
    ke(t.dataset.ke);
  });

  function perbaruiChip() { $("#chipMode").hidden = !S.pengaturan.modePembanding; }

  /* =================== LAYAR PILIH KASUS =================== */
  function renderPilih() {
    const wadah = $("#daftarKasus");
    if (S.arsip) {
      wadah.innerHTML = `
        <button class="kartu-kasus terpilih" data-kasus="arsip" style="--aksen:${warnaKasus("arsip")}">
          <span class="sampul">${window.ikonSVG ? window.ikonSVG(window.SAMPUL_KASUS.arsip) : ""}</span>
          <span class="no">BERKAS #ARSIP</span>
          <h3>Mode Arsip: Semua Kasus</h3>
          <p>Gabungan ${KB.kasus.reduce((n, k) => n + k.benda.length, 0)} benda dari ${KB.kasus.length} kasus. Level paling sulit untuk detektif.</p>
          <div class="ikon-strip">${KB.kasus.map((k) => ikonB(k.benda[0])).join("")}</div>
        </button>`;
      S.kasusId = "arsip";
    } else {
      if (S.kasusId === "arsip") S.kasusId = null;
      wadah.innerHTML = KB.kasus.map((k) => `
        <button class="kartu-kasus ${S.kasusId === k.id ? "terpilih" : ""}" data-kasus="${k.id}" style="--aksen:${warnaKasus(k.id)}">
          <span class="sampul">${window.ikonSVG ? window.ikonSVG(window.SAMPUL_KASUS[k.id]) : ""}</span>
          <span class="no">BERKAS #${k.nomor}</span>
          <h3>${esc(k.nama)}</h3>
          <p>${esc(k.ringkasan)}</p>
          <div class="kaki-kasus"><span class="ikon-strip">${k.benda.slice(0, 6).map((b) => ikonB(b)).join("")}</span><span class="jumlah">${k.benda.length} benda</span></div>
        </button>`).join("");
    }
    $$("#daftarKesulitan .opsi").forEach((o) => o.classList.toggle("terpilih", o.dataset.kesulitan === S.kesulitan));
    $("#btnBukaBerkas").disabled = !S.kasusId;
  }
  $("#daftarKasus").addEventListener("click", (e) => {
    const k = e.target.closest("[data-kasus]"); if (!k) return;
    S.kasusId = k.dataset.kasus;
    $$("#daftarKasus .kartu-kasus").forEach((x) => x.classList.toggle("terpilih", x === k));
    $("#btnBukaBerkas").disabled = false;
  });
  $("#daftarKesulitan").addEventListener("click", (e) => {
    const o = e.target.closest("[data-kesulitan]"); if (!o) return;
    S.kesulitan = o.dataset.kesulitan;
    $$("#daftarKesulitan .opsi").forEach((x) => x.classList.toggle("terpilih", x === o));
  });
  $("#btnBukaBerkas").addEventListener("click", () => { bukaBerkas(true); });

  /* =================== LAYAR BERKAS =================== */
  function bukaBerkas(denganCerita) {
    S.pool = bangunPool();
    document.documentElement.style.setProperty("--aksen-kasus", warnaKasus(S.arsip ? "arsip" : S.kasusId));
    S.rahasia = null;
    if (S.arsip) {
      $("#berkasNomor").textContent = "BERKAS #ARSIP";
      $("#berkasJudul").textContent = "Arsip Gabungan: Semua Kasus";
      $("#berkasRingkasan").textContent = "Semua barang bukti dari ketiga kasus digabung dalam satu lemari arsip. Detektif harus menyaring hingga " + S.pool.length + " kemungkinan.";
    } else {
      const k = kasusById(S.kasusId);
      $("#berkasNomor").textContent = "BERKAS #" + k.nomor;
      $("#berkasJudul").textContent = k.nama;
      $("#berkasRingkasan").textContent = k.ringkasan;
    }
    let nomor = 0;
    const kartu = (b) => `<button class="kartu-benda" data-benda="${b.id}">
        <span class="tag-bb">BB-${String(++nomor).padStart(3, "0")}</span>
        ${b.dipelajari ? '<span class="label-dipelajari">BARU</span>' : ""}
        <span class="ik">${ikonB(b)}</span><span class="nm">${esc(b.nama)}</span></button>`;
    if (S.arsip) {
      $("#gridBerkas").innerHTML = KB.kasus.map((k) => {
        const isi = S.pool.filter((b) => kasusUntukBenda(b.id).id === k.id);
        return `<p class="grup-arsip">#${k.nomor} · ${esc(k.nama)}</p>` + isi.map(kartu).join("");
      }).join("");
    } else {
      $("#gridBerkas").innerHTML = S.pool.map(kartu).join("");
    }
    $("#pilihKasusBaru").innerHTML = KB.kasus.map((k) => `<option value="${k.id}" ${k.id === S.kasusId ? "selected" : ""}>${esc(k.nama)}</option>`).join("");
    $("#pilihKasusBaru").hidden = !S.arsip;
    $("#inputBendaBaru").value = "";
    perbaruiRahasia();
    if (denganCerita) tampilkanCerita(S.arsip ? "arsip" : S.kasusId, () => ke("berkas"));
    else ke("berkas");
  }
  $("#btnBacaCerita").addEventListener("click", () => tampilkanCerita(S.arsip ? "arsip" : S.kasusId, () => ke("berkas"), { labelAkhir: "Kembali ke berkas →" }));

  /* =================== LAYAR CERITA (intro kasus) =================== */
  const CR = { adegan: [], i: 0, selesai: null, timer: null, penuh: "", label: "" };
  function tampilkanCerita(kasusId, selesai, opsi = {}) {
    const adegan = CER[kasusId];
    if (!adegan || !adegan.length) { selesai(); return; }
    const k = kasusId === "arsip" ? { nomor: "ARSIP", nama: "Arsip Gabungan" } : kasusById(kasusId);
    Object.assign(CR, { adegan, i: 0, selesai, label: opsi.labelAkhir || "Buka Berkas Kasus →" });
    $("#ceritaNomor").textContent = "BERKAS #" + k.nomor;
    $("#ceritaKasus").textContent = k.nama;
    document.documentElement.style.setProperty("--aksen-kasus", warnaKasus(kasusId));
    ke("cerita");
    renderAdegan();
  }
  function renderAdegan() {
    const a = CR.adegan[CR.i];
    $("#ceritaIlustrasi").innerHTML = (a.ikon || []).map((k, j) => `<span class="il il-${j}">${window.ikonSVG ? window.ikonSVG(k) : ""}</span>`).join("");
    $("#ceritaJudul").textContent = a.judul;
    $("#ceritaTitik").innerHTML = CR.adegan.map((_, j) => `<i class="${j === CR.i ? "aktif" : j < CR.i ? "lewat" : ""}"></i>`).join("");
    $("#btnCeritaLanjut").textContent = CR.i === CR.adegan.length - 1 ? CR.label : "Lanjut →";
    const panggung = $("#ceritaPanggung"); panggung.classList.remove("masuk"); void panggung.offsetWidth; panggung.classList.add("masuk");
    ketik(a.teks);
  }
  function ketik(teks) {
    clearInterval(CR.timer); CR.penuh = teks;
    const el = $("#ceritaTeks"); el.textContent = ""; let n = 0;
    CR.timer = setInterval(() => { n += 2; el.textContent = teks.slice(0, n); if (n >= teks.length) clearInterval(CR.timer); }, 22);
  }
  function lanjutCerita() {
    const el = $("#ceritaTeks");
    if (el.textContent.length < CR.penuh.length) { clearInterval(CR.timer); el.textContent = CR.penuh; return; }
    if (CR.i < CR.adegan.length - 1) { CR.i++; renderAdegan(); }
    else selesaiCerita();
  }
  function selesaiCerita() { clearInterval(CR.timer); const f = CR.selesai; CR.selesai = null; if (f) f(); }
  $("#btnCeritaLanjut").addEventListener("click", lanjutCerita);
  $("#btnCeritaLewati").addEventListener("click", selesaiCerita);
  $("#ceritaPanggung").addEventListener("click", lanjutCerita);
  document.addEventListener("keydown", (e) => {
    if (!$("#layar-cerita").classList.contains("aktif")) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") { e.preventDefault(); lanjutCerita(); }
    if (e.key === "Escape") selesaiCerita();
  });
  function perbaruiRahasia() {
    const r = S.rahasia;
    $("#rahasiaTerpilih").innerHTML = r ? `Barang bukti rahasiamu: <b class="ikon-sebaris">${ikonB(r, "kecil")} ${esc(r.nama)}</b>` : "Belum ada barang bukti dipilih";
    $("#btnMulaiInterogasi").disabled = !r;
  }
  $("#gridBerkas").addEventListener("click", (e) => {
    const c = e.target.closest("[data-benda]"); if (!c) return;
    const b = S.pool.find((x) => x.id === c.dataset.benda);
    S.rahasia = { id: b.id, nama: b.nama, ikon: b.ikon, svg: b.svg };
    $$("#gridBerkas .kartu-benda").forEach((x) => x.classList.toggle("terpilih", x === c));
    perbaruiRahasia();
  });
  $("#btnPakaiBaru").addEventListener("click", () => {
    const nama = $("#inputBendaBaru").value.trim();
    if (nama.length < 2) { toast("Tulis nama benda terlebih dahulu."); return; }
    const sama = S.pool.find((b) => b.nama.toLowerCase() === nama.toLowerCase());
    if (sama) { toast(`"${sama.nama}" sudah ada di daftar. Pilih kartunya saja.`); return; }
    S.rahasia = { baru: true, nama, ikon: "❓", kasusId: S.arsip ? $("#pilihKasusBaru").value : S.kasusId };
    $$("#gridBerkas .kartu-benda").forEach((x) => x.classList.remove("terpilih"));
    perbaruiRahasia();
  });
  $("#btnMulaiInterogasi").addEventListener("click", mulaiInterogasi);

  /* =================== LAYAR INTEROGASI =================== */
  function mulaiInterogasi() {
    S.jawabanPemain = {}; S.selesai = false; S.sibuk = false;
    // Modul AI hanya menerima daftar kandidat & opsi, BUKAN rahasia pemain
    ai.mulaiRonde(S.pool, { kesulitan: S.kesulitan, modePembanding: S.pengaturan.modePembanding, ...opsiBelajar() });
    $("#labelKasus").textContent = S.arsip ? "Mode Arsip" : kasusById(S.kasusId).nama;
    $("#hitungBatas").textContent = ai.batas;
    $("#pengingatRahasia").innerHTML = `Barang bukti rahasiamu: <b class="ikon-sebaris">${ikonB(S.rahasia, "kecil")} ${esc(S.rahasia.nama)}</b> (jangan bilang-bilang)`;
    $("#catatanRiwayat").innerHTML = "";
    renderPapan(ai.ambilPenjelasan());
    ke("interogasi");
    setTimeout(lanjut, 300);
  }

  function renderPapan(p) {
    const top = new Set(p.kecurigaan.slice(0, 3).map((x) => x.id));
    $("#papanBukti").innerHTML = S.pool.map((b) =>
      `<div class="mini ${p.status[b.id]} ${top.has(b.id) && ai.riwayat.length ? "teratas" : ""}" title="${esc(b.nama)}"><span class="ik">${ikonB(b)}</span>${esc(b.nama)}</div>`).join("");
  }

  function renderCatatan() {
    const p = ai.ambilPenjelasan();
    $("#catatanAlasan").textContent = p.alasanPertanyaan || "-";
    $("#catatanCuriga").innerHTML = p.kecurigaan.map((k) =>
      `<li><span class="ik-curiga">${ikonB(k)}</span><span>${esc(k.nama)}<div class="bar"><i style="width:${Math.round((k.posterior ?? k.kecocokan) * 100)}%"></i></div></span><span class="pct" title="Peluang Bayes; kecocokan ${persen(k.kecocokan)}">${persen(k.posterior ?? k.kecocokan)}</span></li>`).join("");
    $("#catatanAktif").textContent = p.jumlahAktif;
    $("#catatanCoret").textContent = p.jumlahDicoret;
    $("#hitungKe").textContent = ai.riwayat.length;
    $("#hitungTebakan").textContent = ai.jumlahTebakan;
    $("#barProgres").style.width = Math.min(100, (ai.riwayat.length / ai.batas) * 100) + "%";
    renderPapan(p);
  }

  function setGelembung(label, teks) {
    const g = $("#gelembung");
    $("#labelGelembung").textContent = label;
    $("#teksPertanyaan").textContent = teks;
    g.classList.remove("ketik"); void g.offsetWidth; g.classList.add("ketik");
  }

  function kunciJawab(kunci) { $$("#areaJawab .jwb").forEach((b) => (b.disabled = kunci)); }

  function lanjut() {
    if (S.selesai) return;
    const l = ai.langkah();
    renderCatatan();
    if (l.jenis === "tanya") {
      $("#areaTuduh").hidden = true; $("#areaJawab").hidden = false;
      setGelembung(`Pertanyaan ${l.ke} dari maks. ${l.batas}`, l.atribut.tanya);
      kunciJawab(false); S.sibuk = false;
    } else if (l.jenis === "tebak") {
      S_().tuduh();
      $("#areaJawab").hidden = true; $("#areaTuduh").hidden = false;
      setGelembung("Detektif menyimpulkan:", "Saya rasa saya sudah tahu…");
      $("#tuduhIkon").innerHTML = ikonB(l.benda);
      $("#tuduhNama").textContent = l.benda.nama;
      $("#tuduhAlasan").textContent = `Tebakan ke-${l.keKe}. ${l.alasan}`;
      $("#catatanAlasan").textContent = "Mengapa menuduh sekarang: " + l.alasan;
      S.sibuk = false;
    } else {
      akhiriRonde(false, l.alasan);
    }
  }

  function jawab(kode) {
    if (S.sibuk || S.selesai || !ai.pertanyaanAktif) return;
    S.sibuk = true; kunciJawab(true);
    S_().klik();
    const a = ai.pertanyaanAktif;
    S.jawabanPemain[a.id] = kode;
    ai.kirimJawaban(a.id, kode);
    const r = ai.riwayat[ai.riwayat.length - 1];
    $("#catatanRiwayat").insertAdjacentHTML("beforeend",
      `<li>${esc(a.tanya.replace(/^Apakah benda itu /, "").replace(/\?$/, ""))}: <span class="j">${LABEL[kode]}</span> <span class="redup">(${r.aktifSebelum}→${r.aktifSesudah})</span></li>`);
    $("#catatanRiwayat").scrollTop = 1e6;
    setGelembung("Detektif mencatat…", "Hmm… menarik.");
    renderCatatan();
    setTimeout(lanjut, KONFIG.jedaBerpikir);
  }
  $("#areaJawab").addEventListener("click", (e) => { const b = e.target.closest("[data-jawab]"); if (b) jawab(b.dataset.jawab); });
  document.addEventListener("keydown", (e) => {
    if (!$("#layar-interogasi").classList.contains("aktif") || e.target.matches("input,select,textarea")) return;
    const peta = { "1": "ya", "2": "mungkin", "3": "tidak_tahu", "4": "mungkin_tidak", "5": "tidak" };
    if (peta[e.key] && !$("#areaJawab").hidden) jawab(peta[e.key]);
  });

  function tanggapiTuduhan(kataPemain) {
    if (S.sibuk || S.selesai) return;
    const t = ai.tebakanTerakhir;
    const benar = !S.rahasia.baru && t.benda.id === S.rahasia.id;
    // Mesin memverifikasi dengan pilihan rahasia di awal agar data statistik tidak salah catat
    if (kataPemain !== benar) {
      toast(benar ? `Catatan berkas: barang buktimu memang ${S.rahasia.nama}. Dicatat sebagai BENAR.`
                  : `Catatan berkas: barang buktimu adalah ${S.rahasia.nama}, bukan ${t.benda.nama}. Dicatat sebagai SALAH.`, 3600);
    }
    if (benar) { S_().benar(); setTimeout(() => akhiriRonde(true), 700); S.sibuk = true; return; }
    S_().salah();
    ai.tolakTebakan(t.benda.id);
    S.sibuk = true;
    setGelembung("Detektif menggaruk kepala:", `Bukan ${t.benda.nama}? Baik, interogasi dilanjutkan.`);
    renderCatatan();
    setTimeout(lanjut, KONFIG.jedaBerpikir + 400);
  }
  $("#btnTuduhBenar").addEventListener("click", () => tanggapiTuduhan(true));
  $("#btnTuduhSalah").addEventListener("click", () => tanggapiTuduhan(false));

  /* =================== AKHIR RONDE & HASIL =================== */
  function akhiriRonde(menang, alasanMenyerah) {
    S.selesai = true;
    const tebakAkhir = ai.tebakanTerakhir ? ai.tebakanTerakhir.benda : null;
    catatStatistik({
      sumber: "tunggal",
      waktu: new Date().toISOString(),
      kasus: S.arsip ? "arsip" : S.kasusId,
      kesulitan: S.kesulitan,
      modeAI: S.pengaturan.modePembanding ? "pembanding_acak" : "heuristik",
      jumlahKandidat: S.pool.length,
      jumlahPertanyaan: ai.riwayat.length,
      jumlahTebakan: ai.jumlahTebakan,
      berhasil: menang,
      barangBukti: S.rahasia.nama,
      bendaBaru: !!S.rahasia.baru,
      tebakanAkhir: tebakAkhir ? tebakAkhir.nama : "-"
    });

    // AI belajar dari ronde ini: mesin permainan tahu barang bukti yang sebenarnya
    if (!S.rahasia.baru) rekamPengalaman(S.rahasia.id, ai.riwayat);

    setTimeout(() => (menang ? S_().menang() : S_().kalah()), menang ? 1700 : 300);
    if (window.EfekHasil) {
      const bAsli = S.rahasia.baru ? { nama: S.rahasia.nama, ikon: "❓" } : (S.pool.find((x) => x.id === S.rahasia.id) || S.rahasia);
      window.EfekHasil.tampilkan({
        menang, benda: bAsli,
        ringkas: menang ? `Terpecahkan dalam <b>${ai.riwayat.length}</b> pertanyaan dan <b>${ai.jumlahTebakan}</b> tebakan.`
                        : (S.rahasia.baru ? "Benda ini belum ada di arsip DICE. Ajari DICE supaya lain kali bisa menebaknya." : `DICE sudah bertanya ${ai.riwayat.length} kali. Bantu ia belajar dari kasus ini.`)
      });
    }
    const cap = $("#stempelHasil");
    cap.textContent = menang ? "KASUS TERPECAHKAN" : "KASUS BELUM TERPECAHKAN";
    cap.classList.toggle("kalah", !menang);
    cap.style.animation = "none"; void cap.offsetWidth; cap.style.animation = "";
    $("#hasilRingkas").innerHTML = menang
      ? `DICE menemukan <b class="ikon-sebaris">${ikonB(S.rahasia, "kecil")} ${esc(S.rahasia.nama)}</b> dalam <b>${ai.riwayat.length}</b> pertanyaan dan <b>${ai.jumlahTebakan}</b> tebakan.`
      : `DICE gagal menemukan <b class="ikon-sebaris">${ikonB(S.rahasia, "kecil")} ${esc(S.rahasia.nama)}</b> setelah ${ai.riwayat.length} pertanyaan dan ${ai.jumlahTebakan} tebakan. ${alasanMenyerah ? esc(alasanMenyerah) : ""}`;

    // Rantai deduksi: untuk barang bukti asli jika ada di basis pengetahuan, jika tidak untuk tebakan terakhir
    const sasaran = !S.rahasia.baru ? S.pool.find((b) => b.id === S.rahasia.id) : tebakAkhir;
    renderRantai(sasaran, menang);

    if (!menang) renderBelajar(tebakAkhir); else $("#panelBelajar").hidden = true;
    if (window.Masukan) window.Masukan.pasang($("#panelMasukan"), {
      sumber: "tunggal", kasus: S.arsip ? "arsip" : S.kasusId, kesulitan: S.kesulitan, berhasil: menang,
      barangBukti: S.rahasia.nama, jumlahPertanyaan: ai.riwayat.length, jumlahTebakan: ai.jumlahTebakan
    });
    $(".hasil-grid").classList.toggle("satu", menang);
    ke("hasil");
  }

  function renderRantai(benda, menang) {
    const tb = $("#tabelRantai tbody");
    if (!benda) { tb.innerHTML = `<tr><td colspan="5" class="redup">Tidak ada data.</td></tr>`; $("#kesimpulanRantai").textContent = ""; return; }
    const rantai = ai.rantaiDeduksi(benda.id);
    $("#rantaiKet").textContent = (S.rahasia.baru ? "Benda barumu belum ada di basis pengetahuan, jadi rantai ditampilkan untuk tebakan terakhir AI: " : "Bagaimana setiap jawabanmu memengaruhi kecocokan ") + benda.nama + ".";
    tb.innerHTML = rantai.map((r, i) => `<tr>
      <td class="num">${i + 1}</td>
      <td>${esc(r.atribut.tanya)}<div class="redup kecil">kandidat aktif ${r.aktifSebelum} → ${r.aktifSesudah}</div></td>
      <td>${r.jawaban}</td>
      <td>${r.nilaiBenda}</td>
      <td class="st-${r.status}">${r.status === "cocok" ? "✓ cocok" : r.status === "bertentangan" ? "✗ bertentangan" : "· netral"} <span class="redup">(${r.kontribusi > 0 ? "+" : ""}${r.kontribusi})</span></td>
    </tr>`).join("");
    const cocok = rantai.filter((r) => r.status === "cocok").length;
    const tentang = rantai.filter((r) => r.status === "bertentangan").length;
    const k = ai.kecocokan(benda.id);
    $("#kesimpulanRantai").textContent = `${cocok} cocok · ${tentang} bertentangan · ${rantai.length - cocok - tentang} netral → kecocokan ${benda.nama} = ${persen(k)}` + (menang ? " ✔" : "");
  }

  /* ---------- Modul belajar (UI) ---------- */
  function renderBelajar(tebakAkhir) {
    const panel = $("#panelBelajar"), isi = $("#isiBelajar");
    panel.hidden = false;

    if (S.rahasia.baru) {
      // Ajarkan benda baru: isi semua atribut, terisi otomatis dari jawaban interogasi
      const nilai = {};
      KB.atribut.forEach((a) => {
        const j = S.jawabanPemain[a.id];
        if (j === "ya" || j === "mungkin") nilai[a.id] = true;
        else if (j === "tidak" || j === "mungkin_tidak") nilai[a.id] = false;
      });
      const baris = () => KB.atribut.map((a) => `
        <span class="${nilai[a.id] === undefined ? "kosong" : ""}">${esc(a.tanya)}</span>
        <span class="yt" data-atr="${a.id}">
          <button class="${nilai[a.id] === true ? "on y" : ""}" data-v="1">Ya</button>
          <button class="${nilai[a.id] === false ? "on t" : ""}" data-v="0">Tidak</button>
        </span>`).join("");
      isi.innerHTML = `
        <p>Bantu detektif mengenali <b>${esc(S.rahasia.nama)}</b>. Jawaban dari interogasi sudah terisi otomatis; lengkapi yang berwarna kuning.</p>
        <div class="form-atribut" id="formAtribut">${baris()}</div>
        <div class="tombol-grup"><button class="btn btn-utama" id="btnSimpanBaru">Simpan ke arsip</button></div>
        <p class="redup kecil">Benda baru aktif setelah diajarkan di ${ATURAN.ambangVerifikasi} sesi berbeda atau disetujui admin. Ini mencegah data iseng masuk ke basis pengetahuan.</p>`;
      $("#formAtribut").addEventListener("click", (e) => {
        const b = e.target.closest("button[data-v]"); if (!b) return;
        const id = b.parentElement.dataset.atr; nilai[id] = b.dataset.v === "1";
        $("#formAtribut").innerHTML = baris();
      });
      $("#btnSimpanBaru").addEventListener("click", () => {
        const kosong = KB.atribut.filter((a) => nilai[a.id] === undefined).length;
        if (kosong) { toast(`Masih ada ${kosong} atribut yang belum diisi.`); return; }
        const e = belajar.ajarkanBendaBaru(S.rahasia.kasusId, S.rahasia.nama, nilai, sesiId);
        isi.innerHTML = `<p>✅ <b>${esc(e.nama)}</b> tersimpan.</p>
          <p>Status: <span class="status ${e.status}">${e.status}</span>, sudah diajarkan di ${e.sesi.length}/${ATURAN.ambangVerifikasi} sesi.</p>
          <p class="redup kecil">${e.status === "aktif" ? "Benda ini sekarang ikut muncul di berkas kasus." : "Benda ini akan muncul setelah terverifikasi."}</p>`;
      });
      return;
    }

    // Benda sudah ada: cari jawaban yang bertentangan dengan basis pengetahuan
    const bendaAsli = S.pool.find((b) => b.id === S.rahasia.id);
    const himp = new Set(bendaAsli.benar);
    const konflik = Object.entries(S.jawabanPemain).filter(([a, j]) => {
      const v = ATURAN.nilaiJawaban[j]; return v !== 0 && (v > 0) !== himp.has(a);
    });
    if (!konflik.length) {
      const pembeda = tebakAkhir ? KB.atribut.filter((a) => himp.has(a.id) !== new Set(tebakAkhir.benar).has(a.id) && !(a.id in S.jawabanPemain)) : [];
      isi.innerHTML = `<p>Semua jawabanmu konsisten dengan arsip. Detektif hanya kehabisan pertanyaan atau tebakan.</p>` +
        (pembeda.length ? `<p>Pertanyaan yang sebenarnya bisa membedakan <b>${esc(bendaAsli.nama)}</b> dari <b>${esc(tebakAkhir.nama)}</b>, tetapi belum sempat ditanyakan:</p>
          <ul class="kecil">${pembeda.slice(0, 5).map((a) => `<li>${esc(a.tanya)} (${esc(bendaAsli.nama)}: ${himp.has(a.id) ? "Ya" : "Tidak"})</li>`).join("")}</ul>
          <p class="redup kecil">Coba tingkat kesulitan yang lebih mudah agar detektif punya lebih banyak kesempatan bertanya.</p>` : "");
      return;
    }
    isi.innerHTML = `<p>Ada <b>${konflik.length}</b> jawaban yang berbeda dengan arsip tentang <b>${esc(bendaAsli.nama)}</b>. Mana yang benar?</p>` +
      konflik.map(([a, j], i) => `
        <div class="konflik" data-i="${i}">
          <div>${esc(KB.atribut.find((x) => x.id === a).tanya)}</div>
          <div class="redup kecil">Jawabanmu: <b>${LABEL[j]}</b> · Arsip: <b>${himp.has(a) ? "Ya" : "Tidak"}</b></div>
          <div class="tombol-grup">
            <button class="btn btn-garis" data-aksi="arsip" data-a="${a}">Arsip benar (saya keliru)</button>
            <button class="btn btn-garis" data-aksi="koreksi" data-a="${a}" data-v="${ATURAN.nilaiJawaban[j] > 0 ? 1 : 0}">Jawaban saya benar, ajukan koreksi</button>
          </div>
        </div>`).join("") +
      `<p class="redup kecil">Koreksi aktif setelah diusulkan di ${ATURAN.ambangVerifikasi} sesi berbeda atau disetujui admin.</p>`;
    isi.onclick = (e) => {
      const b = e.target.closest("[data-aksi]"); if (!b) return;
      const kotak = b.closest(".konflik");
      if (b.dataset.aksi === "koreksi") {
        const k = belajar.ajukanKoreksi(bendaAsli.id, bendaAsli.nama, b.dataset.a, b.dataset.v === "1", sesiId);
        kotak.querySelector(".tombol-grup").innerHTML = `<span class="status ${k.status}">${k.status}</span> <span class="redup kecil">diusulkan ${k.sesi.length}/${ATURAN.ambangVerifikasi} sesi</span>`;
      } else {
        kotak.querySelector(".tombol-grup").innerHTML = `<span class="redup kecil">Dicatat: arsip dipertahankan.</span>`;
      }
      kotak.classList.add("selesai");
    };
  }

  $("#btnMainLagi").addEventListener("click", () => { bukaBerkas(); });

  /* =================== STATISTIK & SIMULASI =================== */
  function ringkas(rows) {
    if (!rows.length) return null;
    const rata = (f) => rows.reduce((s, r) => s + f(r), 0) / rows.length;
    return { n: rows.length, akurasi: rata((r) => (r.berhasil ? 1 : 0)), q: rata((r) => r.jumlahPertanyaan), t: rata((r) => r.jumlahTebakan) };
  }
  /** Catat satu ronde: selalu ke browser ini, dan ke database bila terhubung */
  function catatStatistik(rec) {
    const stat = baca(KONFIG.kunciStatistik, []);
    stat.push(rec); tulis(KONFIG.kunciStatistik, stat);
    if (window.DB && DB.daring()) DB.tambah("statistik", rec).catch(() => {});
  }
  async function ambilStatistik() {
    if (window.DB && DB.daring()) {
      try { return { sumber: "database", data: Object.values((await DB.baca("statistik")) || {}) }; } catch (e) { /* jatuh ke lokal */ }
    }
    return { sumber: "lokal", data: baca(KONFIG.kunciStatistik, []) };
  }
  async function renderStatistik() {
    const { sumber, data: stat } = await ambilStatistik();
    $("#sumberStatistik").textContent = sumber === "database"
      ? `Sumber: database bersama (semua perangkat & Mode Kelas), ${stat.length} ronde.`
      : `Sumber: browser ini saja (database tidak terhubung), ${stat.length} ronde.`;
    const baris = [["heuristik", "AI Heuristik"], ["pembanding_acak", "Pembanding (acak)"]].map(([m, label]) => {
      const r = ringkas(stat.filter((s) => s.modeAI === m));
      return `<tr><td>${label}</td>${r ? `<td class="num">${r.n}</td><td class="num">${persen(r.akurasi)}</td><td class="num">${r.q.toFixed(1)}</td><td class="num">${r.t.toFixed(2)}</td>` : `<td colspan="4" class="redup">belum ada data</td>`}</tr>`;
    }).join("");
    $("#tabelStatistik tbody").innerHTML = baris;
    $("#toggPembanding").checked = S.pengaturan.modePembanding;
    $("#toggBelajar").checked = S.pengaturan.belajar !== false;
    const P = belajar.pengalaman;
    const nJawab = Object.values(P.ragu || {}).reduce((t, g) => t + (g[1] || 0), 0);
    $("#infoPengalaman").textContent = `Pengalaman AI saat ini: ${P.ronde || 0} ronde, ${Math.round(nJawab)} jawaban dipelajari, ${Object.keys(P.benda || {}).length} benda pernah dimainkan.`;
    $("#ujiKasus").innerHTML = KB.kasus.map((k) => `<option value="${k.id}">${esc(k.nama)}</option>`).join("") + `<option value="arsip">Mode Arsip (semua)</option>`;
    $("#simKasus").innerHTML = KB.kasus.map((k) => `<option value="${k.id}">${esc(k.nama)}</option>`).join("") + `<option value="arsip">Mode Arsip (semua)</option>`;
  }
  $("#toggBelajar").addEventListener("change", (e) => {
    S.pengaturan.belajar = e.target.checked; tulis(KONFIG.kunciPengaturan, S.pengaturan);
    toast(e.target.checked ? "AI belajar dari setiap permainan." : "Pembelajaran dimatikan: AI hanya memakai data pakar.");
  });
  $("#toggPembanding").addEventListener("change", (e) => {
    S.pengaturan.modePembanding = e.target.checked; tulis(KONFIG.kunciPengaturan, S.pengaturan); perbaruiChip();
    toast(e.target.checked ? "Mode Pembanding aktif: AI memilih pertanyaan secara acak." : "Mode Pembanding nonaktif: AI memakai heuristik.");
  });
  $("#btnUnduhRiwayat").addEventListener("click", async () => {
    const { data: stat } = await ambilStatistik();
    if (!stat.length) { toast("Belum ada ronde yang tercatat."); return; }
    const kolom = [...new Set(stat.flatMap((s) => Object.keys(s)))];
    unduh("riwayat_detektif_ai.csv", "﻿" + keCSV([kolom, ...stat.map((s) => kolom.map((k) => s[k]))]));
  });
  $("#btnResetStat").addEventListener("click", () => {
    if (!confirmSederhana("btnResetStat")) return;
    tulis(KONFIG.kunciStatistik, []);
    if (window.DB && DB.daring()) DB.hapus("statistik").catch(() => {});
    renderStatistik(); toast("Statistik dihapus.");
  });

  // Konfirmasi dua kali klik (menghindari dialog browser)
  const tunggu = {};
  function confirmSederhana(id) {
    if (tunggu[id]) { clearTimeout(tunggu[id].t); delete tunggu[id]; return true; }
    const b = document.getElementById(id), asli = b.textContent;
    b.textContent = "Klik sekali lagi untuk yakin";
    tunggu[id] = { t: setTimeout(() => { b.textContent = asli; delete tunggu[id]; }, 3000) };
    return false;
  }

  /** Simulasi: saksi virtual yang selalu jujur memainkan setiap benda */
  function simulasi(pool, kesulitan, modePembanding, ulang) {
    const hasil = [];
    for (const s of pool) {
      for (let u = 0; u < ulang; u++) {
        const m = new window.ModulAI(KB.atribut);
        m.mulaiRonde(pool, { kesulitan, modePembanding, ...opsiBelajar() });
        let menang = false, tebakPertama = false;
        for (let i = 0; i < 200; i++) {
          const l = m.langkah();
          if (l.jenis === "tanya") m.kirimJawaban(l.atribut.id, s.benar.includes(l.atribut.id) ? "ya" : "tidak");
          else if (l.jenis === "tebak") { if (l.benda.id === s.id) { menang = true; tebakPertama = l.keKe === 1; break; } m.tolakTebakan(l.benda.id); }
          else break;
        }
        hasil.push({ benda: s.nama, mode: modePembanding ? "acak" : "heuristik", pertanyaan: m.riwayat.length, tebakan: m.jumlahTebakan, berhasil: menang, tebakanPertama: tebakPertama });
      }
    }
    return hasil;
  }
  let hasilSimTerakhir = [];
  $("#btnSimulasi").addEventListener("click", () => {
    const kid = $("#simKasus").value, kes = $("#simKesulitan").value;
    const pool = kid === "arsip" ? belajar.terapkan(KB.kasus.flatMap((k) => k.benda), KB.kasus.map((k) => k.id))
                                 : belajar.terapkan(kasusById(kid).benda, [kid]);
    $("#hasilSimulasi").innerHTML = `<p class="redup">Menjalankan simulasi…</p>`;
    setTimeout(() => {
      const h = simulasi(pool, kes, false, 3), a = simulasi(pool, kes, true, 3);
      hasilSimTerakhir = [...h, ...a].map((r) => ({ kasus: kid, kesulitan: kes, ...r }));
      const R = (rows) => ({ q: rows.reduce((s, r) => s + r.pertanyaan, 0) / rows.length, acc: rows.filter((r) => r.berhasil).length / rows.length, t1: rows.filter((r) => r.tebakanPertama).length / rows.length });
      const H = R(h), A = R(a), maxQ = Math.max(H.q, A.q, 1);
      const bar = (label, kls, nilai, maks, teks) => `<div class="baris ${kls}"><span>${label}</span><span class="trek"><i style="width:${(nilai / maks) * 100}%"></i></span><span class="num">${teks}</span></div>`;
      const hemat = Math.round((1 - H.q / A.q) * 100);
      $("#hasilSimulasi").innerHTML = `
        <div class="bar-banding">
          <h4>Rata-rata jumlah pertanyaan (lebih kecil lebih baik)</h4>
          ${bar("AI Heuristik", "ai", H.q, maxQ, H.q.toFixed(1))}
          ${bar("Acak", "acak", A.q, maxQ, A.q.toFixed(1))}
          <h4>Berhasil menebak (maks. 3 tebakan)</h4>
          ${bar("AI Heuristik", "ai", H.acc, 1, persen(H.acc))}
          ${bar("Acak", "acak", A.acc, 1, persen(A.acc))}
          <h4>Benar pada tebakan pertama</h4>
          ${bar("AI Heuristik", "ai", H.t1, 1, persen(H.t1))}
          ${bar("Acak", "acak", A.t1, 1, persen(A.t1))}
        </div>
        <p class="sorotan">Dengan ${pool.length} kandidat (tingkat ${kes}), pemilihan pertanyaan berbasis information gain ${hemat >= 0 ? `menghemat <b>${hemat}%</b> pertanyaan` : `membutuhkan ${-hemat}% pertanyaan lebih banyak`} dibanding pertanyaan acak, dan menebak benar pada percobaan pertama ${persen(H.t1)} vs ${persen(A.t1)}.</p>
        <p class="redup kecil">${pool.length} benda × 3 ulangan × 2 mode = ${hasilSimTerakhir.length} permainan simulasi.</p>
        <div class="tombol-grup"><button class="btn btn-garis" id="btnUnduhSim">⬇ Unduh hasil simulasi (CSV)</button></div>`;
      $("#btnUnduhSim").onclick = () => {
        const kolom = Object.keys(hasilSimTerakhir[0]);
        unduh(`simulasi_${kid}_${kes}.csv`, "﻿" + keCSV([kolom, ...hasilSimTerakhir.map((s) => kolom.map((k) => s[k]))]));
      };
    }, 30);
  });

  /* =================== UJI KEMAMPUAN BELAJAR =================== */
  /** Pengalaman di memori terpisah agar uji tidak mengubah pengalaman AI yang asli */
  class BelajarUji extends window.ModulBelajar {
    constructor() { super(); this._p = { benda: {}, ragu: {}, ronde: 0 }; }
    simpanPengalaman() { /* hanya di memori */ }
  }
  $("#btnUjiBelajar").addEventListener("click", () => {
    const kid = $("#ujiKasus").value, keliru = +$("#ujiKeliru").value, BISING = 0.05;
    const pool = kid === "arsip" ? KB.kasus.flatMap((k) => k.benda) : kasusById(kid).benda;
    let benih = 20261207;
    const acak = () => ((benih = (benih * 16807) % 2147483647) / 2147483647);
    // "Kenyataan" di lapangan: data pakar dengan sebagian atribut terbalik
    const nyata = {}; const dibalik = [];
    pool.forEach((b) => { nyata[b.id] = {}; KB.atribut.forEach((a) => {
      let v = b.benar.includes(a.id); if (acak() < keliru) { v = !v; dibalik.push([b.id, a.id]); } nyata[b.id][a.id] = v; }); });
    const otak = new BelajarUji();
    const main = (s) => {
      const m = new window.ModulAI(KB.atribut);
      m.mulaiRonde(pool, { kesulitan: "normal", pengalaman: otak.pengalaman.benda, keraguan: otak.pengalaman.ragu, acak });
      let menang = 0, pertama = 0;
      for (let i = 0; i < 200; i++) {
        const l = m.langkah();
        if (l.jenis === "tanya") { let v = nyata[s.id][l.atribut.id]; if (acak() < BISING) v = !v; m.kirimJawaban(l.atribut.id, v ? "ya" : "tidak"); }
        else if (l.jenis === "tebak") { if (l.benda.id === s.id) { menang = 1; pertama = l.keKe === 1 ? 1 : 0; break; } m.tolakTebakan(l.benda.id); }
        else break;
      }
      return { menang, pertama, q: m.riwayat.length, m };
    };
    const ukur = () => { let a = 0, p = 0, q = 0, n = 0; pool.forEach((s) => { for (let r = 0; r < 2; r++) { const x = main(s); a += x.menang; p += x.pertama; q += x.q; n++; } }); return { acc: a / n, t1: p / n, q: q / n }; };
    const latihan = Math.min(2400, pool.length * (kid === "arsip" ? 10 : 15));
    const wadah = $("#hasilUjiBelajar");
    wadah.innerHTML = `<p class="redup">Mengukur AI sebelum belajar…</p>`;
    $("#btnUjiBelajar").disabled = true;
    setTimeout(() => {
      const sebelum = ukur();
      let selesai = 0;
      const titik = [{ ronde: 0, ...sebelum }];
      const langkahLatih = () => {
        const batch = Math.min(60, latihan - selesai);
        for (let i = 0; i < batch; i++) { const s = pool[Math.floor(acak() * pool.length)]; otak.catatRonde(s.id, main(s).m.riwayat); }
        selesai += batch;
        if (selesai % Math.max(60, Math.round(latihan / 4 / 60) * 60) === 0 && selesai < latihan) titik.push({ ronde: selesai, ...ukur() });
        wadah.innerHTML = `<p class="redup">Latihan: ${selesai} / ${latihan} ronde…</p><div class="progres"><div style="width:${(selesai / latihan) * 100}%"></div></div>`;
        if (selesai < latihan) { setTimeout(langkahLatih, 0); return; }
        const sesudah = ukur(); titik.push({ ronde: selesai, ...sesudah });
        // Berapa banyak data pakar keliru yang berhasil dikoreksi AI?
        const peluang = new window.ModulAI(KB.atribut); peluang.mulaiRonde(pool, { pengalaman: otak.pengalaman.benda });
        const teramati = dibalik.filter(([b, a]) => (otak.pengalaman.benda[b] || {})[a]);
        const dikoreksi = teramati.filter(([b, a]) => (peluang.peluang(peluang.kandidat.find((x) => x.id === b), a) >= 0.5) === nyata[b][a]);
        const bar = (label, kls, nilai, teks) => `<div class="baris ${kls}"><span>${label}</span><span class="trek"><i style="width:${Math.min(100, nilai * 100)}%"></i></span><span class="num">${teks}</span></div>`;
        wadah.innerHTML = `
          <div class="bar-banding">
            <h4>Berhasil menebak (maks. 3 tebakan)</h4>
            ${bar("Sebelum", "acak", sebelum.acc, persen(sebelum.acc))}
            ${bar("Sesudah", "ai", sesudah.acc, persen(sesudah.acc))}
            <h4>Benar pada tebakan pertama</h4>
            ${bar("Sebelum", "acak", sebelum.t1, persen(sebelum.t1))}
            ${bar("Sesudah", "ai", sesudah.t1, persen(sesudah.t1))}
          </div>
          <table class="tabel tabel-kecil"><thead><tr><th>Setelah latihan</th><th>Berhasil</th><th>Tebakan pertama</th><th>Rata-rata pertanyaan</th></tr></thead>
          <tbody>${titik.map((t) => `<tr><td>${t.ronde} ronde</td><td class="num">${persen(t.acc)}</td><td class="num">${persen(t.t1)}</td><td class="num">${t.q.toFixed(1)}</td></tr>`).join("")}</tbody></table>
          <p class="sorotan">Dengan ${persen(keliru)} data pakar keliru dan saksi yang kadang salah, akurasi AI naik dari <b>${persen(sebelum.acc)}</b> menjadi <b>${persen(sesudah.acc)}</b> setelah ${latihan} ronde latihan. Dari ${dibalik.length} data keliru, ${teramati.length} sempat ditanyakan saat latihan dan <b>${dikoreksi.length}</b> di antaranya (${teramati.length ? persen(dikoreksi.length / teramati.length) : "0%"}) berhasil dikoreksi sendiri oleh AI.</p>`;
        $("#btnUjiBelajar").disabled = false;
      };
      setTimeout(langkahLatih, 20);
    }, 30);
  });

  /* =================== ADMIN =================== */
  let adminMasuk = false;
  function renderAdmin() {
    $("#adminKunci").hidden = adminMasuk; $("#adminIsi").hidden = !adminMasuk;
    if (!adminMasuk) return;
    belajar.data = belajar.muat();
    const d = belajar.data;
    $("#adminBendaBaru").innerHTML = d.bendaBaru.length ? d.bendaBaru.map((e, i) => `
      <div class="item-admin">
        <div><b>${esc(e.nama)}</b> <span class="redup">· kasus ${esc(e.kasusId)} · ${e.sesi.length} sesi · ${Object.values(e.suara).filter((s) => s.ya > s.tidak).length} atribut "ya"</span></div>
        <div><span class="status ${e.status}">${e.status}</span>
          ${e.status !== "aktif" ? `<button class="btn btn-garis" data-setujui="bendaBaru" data-i="${i}">Setujui</button>` : ""}
          ${e.status !== "ditolak" ? `<button class="btn btn-teks bahaya" data-tolak="bendaBaru" data-i="${i}">Tolak</button>` : ""}</div>
      </div>`).join("") : `<p class="redup">Belum ada.</p>`;
    renderPengalamanAdmin();
    renderMasukanAdmin();
    $("#adminKoreksi").innerHTML = d.koreksi.length ? d.koreksi.map((k, i) => `
      <div class="item-admin">
        <div><b>${esc(k.namaBenda)}</b>: ${esc(KB.atribut.find((a) => a.id === k.atributId).tanya)} → <b>${k.nilaiBaru ? "Ya" : "Tidak"}</b> <span class="redup">· ${k.sesi.length} sesi</span></div>
        <div><span class="status ${k.status}">${k.status}</span>
          ${k.status !== "aktif" ? `<button class="btn btn-garis" data-setujui="koreksi" data-i="${i}">Setujui</button>` : ""}
          ${k.status !== "ditolak" ? `<button class="btn btn-teks bahaya" data-tolak="koreksi" data-i="${i}">Tolak</button>` : ""}</div>
      </div>`).join("") : `<p class="redup">Belum ada.</p>`;
  }
  $("#btnMasukAdmin").addEventListener("click", () => {
    if ($("#inputPin").value === KONFIG.pinAdmin) { adminMasuk = true; renderAdmin(); }
    else toast("PIN salah.");
  });
  $("#inputPin").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#btnMasukAdmin").click(); });
  $("#adminIsi").addEventListener("click", (e) => {
    const s = e.target.closest("[data-setujui]"), t = e.target.closest("[data-tolak]");
    if (s) { belajar.setujui(s.dataset.setujui, +s.dataset.i); renderAdmin(); toast("Disetujui dan aktif di permainan."); }
    if (t) { belajar.tolak(t.dataset.tolak, +t.dataset.i); renderAdmin(); toast("Ditolak."); }
  });
  $("#btnEksporKB").addEventListener("click", () => {
    const kb = { ...KB, kasus: KB.kasus.map((k) => ({ ...k, benda: belajar.terapkan(k.benda, [k.id]) })) };
    unduh("basis_pengetahuan_detektif_ai.json", JSON.stringify(kb, null, 2), "application/json");
  });
  let masukanTerakhir = [];
  async function renderMasukanAdmin() {
    if (!window.Masukan) return;
    const daftar = (await window.Masukan.ambilSemua()).sort((a, b) => String(b.waktu).localeCompare(String(a.waktu)));
    masukanTerakhir = daftar;
    const w = $("#adminMasukan");
    if (!daftar.length) { w.innerHTML = `<p class="redup">Belum ada masukan.</p>`; return; }
    const rata = (k) => { const xs = daftar.map((d) => d[k]).filter((x) => typeof x === "number" && x > 0); return xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length) : null; };
    const hitung = {}; daftar.forEach((d) => (d.label || []).forEach((l) => { hitung[l] = (hitung[l] || 0) + 1; }));
    const namaLabel = Object.fromEntries(window.Masukan.LABEL.map((l) => [l.id, l.teks]));
    const bin = (x) => x == null ? "-" : `${x.toFixed(1)} / 5`;
    w.innerHTML = `
      <div class="ringkas-masukan">
        <div><b>${daftar.length}</b><span>masukan</span></div>
        <div><b>${bin(rata("nilai"))}</b><span>keseruan</span></div>
        <div><b>${bin(rata("mudahDipahami"))}</b><span>penjelasan mudah dipahami</span></div>
        <div><b>${bin(rata("terasaPintar"))}</b><span>DICE terasa pintar</span></div>
      </div>
      ${Object.keys(hitung).length ? `<p class="kecil">${Object.entries(hitung).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<span class="chip gelap">${esc(namaLabel[k] || k)} · ${n}</span>`).join(" ")}</p>` : ""}
      <table class="tabel tabel-kecil"><thead><tr><th>Waktu</th><th>Nama</th><th>Sumber</th><th>★</th><th>Komentar</th></tr></thead><tbody>
      ${daftar.slice(0, 25).map((d) => `<tr><td>${esc(new Date(d.waktu).toLocaleString("id-ID", { dateStyle: "short", timeStyle: "short" }))}</td>
        <td>${esc(d.nama || "-")}</td><td>${esc(d.sumber === "kelas" ? "Mode Kelas" + (d.ruang ? " " + d.ruang : "") : "Main sendiri")}${d.berhasil === true ? " ✔" : d.berhasil === false ? " ✘" : ""}</td>
        <td class="num">${d.nilai || "-"}</td><td>${esc(d.komentar || "")}</td></tr>`).join("")}
      </tbody></table>${daftar.length > 25 ? `<p class="redup kecil">Menampilkan 25 terbaru. Unduh CSV untuk semuanya.</p>` : ""}`;
  }
  $("#btnUnduhMasukan").addEventListener("click", () => {
    if (!masukanTerakhir.length) { toast("Belum ada masukan."); return; }
    const kolom = ["waktu", "nama", "sumber", "ruang", "kasus", "kesulitan", "berhasil", "barangBukti", "jumlahPertanyaan", "nilai", "mudahDipahami", "terasaPintar", "label", "komentar"];
    unduh("masukan_dice.csv", "\uFEFF" + keCSV([kolom, ...masukanTerakhir.map((d) => kolom.map((k) => Array.isArray(d[k]) ? d[k].join("; ") : d[k]))]));
  });
  $("#btnHapusMasukan").addEventListener("click", async () => {
    if (!confirmSederhana("btnHapusMasukan")) return;
    await window.Masukan.hapusSemua(); renderMasukanAdmin(); toast("Semua masukan dihapus.");
  });

  function renderPengalamanAdmin() {
    const P = belajar.pengalaman;
    const semua = KB.kasus.flatMap((k) => k.benda);
    const m = new window.ModulAI(KB.atribut); m.mulaiRonde(semua, { pengalaman: P.benda, keraguan: P.ragu });
    const berubah = [];
    Object.entries(P.benda || {}).forEach(([bid, atr]) => {
      const b = semua.find((x) => x.id === bid); if (!b) return;
      Object.entries(atr).forEach(([aid, e]) => {
        const pakar = m.nilaiPakar(m.kandidat.find((x) => x.id === bid), aid);
        const p = m.peluang(m.kandidat.find((x) => x.id === bid), aid);
        const geser = Math.abs(p - (pakar ? 0.95 : 0.05));
        if (geser >= 0.15) berubah.push({ b, a: m.peta[aid], pakar, p, ya: e[0] || 0, tidak: e[1] || 0, geser, balik: (p >= 0.5) !== pakar });
      });
    });
    berubah.sort((x, y) => y.geser - x.geser);
    const ragu = KB.atribut.map((a) => ({ a, r: m.tingkatRagu(a.id), n: ((P.ragu || {})[a.id] || [0, 0])[1] })).filter((x) => x.r > 0).sort((x, y) => y.r - x.r).slice(0, 6);
    $("#adminPengalaman").innerHTML = `
      <p>AI sudah belajar dari <b>${P.ronde || 0}</b> ronde. ${berubah.filter((x) => x.balik).length} keyakinan berbalik dari data pakar, dan ${berubah.filter((x) => !x.balik).length} lainnya menjadi kurang yakin.</p>
      ${berubah.length ? `<table class="tabel tabel-kecil"><thead><tr><th>Benda</th><th>Pertanyaan</th><th>Data pakar</th><th>Jawaban pemain (ya/tidak)</th><th>Keyakinan AI sekarang</th></tr></thead><tbody>
        ${berubah.slice(0, 15).map((x) => `<tr><td class="ikon-sebaris">${ikonB(x.b, "kecil")} ${esc(x.b.nama)}</td><td>${esc(x.a.tanya)}</td><td>${x.pakar ? "Ya" : "Tidak"}</td><td class="num">${x.ya.toFixed(1)} / ${x.tidak.toFixed(1)}</td>
          <td class="${x.balik ? "st-bertentangan" : ""}">${x.p >= 0.5 ? "Ya" : "Tidak"} ${persen(x.p >= 0.5 ? x.p : 1 - x.p)}${x.balik ? " (berbalik)" : ""}</td></tr>`).join("")}</tbody></table>
        <p class="redup kecil">Keyakinan yang berbalik sebaiknya dicek: bisa jadi data pakar di kb.js memang perlu diperbaiki.</p>` : `<p class="redup">Belum ada keyakinan yang bergeser. AI perlu beberapa ronde dengan jawaban berbeda dari data pakar sebelum berubah pikiran.</p>`}
      ${ragu.length ? `<h4 class="judul-kecil">Pertanyaan yang paling sering dijawab ragu</h4><ul class="kecil">${ragu.map((x) => `<li>${esc(x.a.tanya)}: ${persen(x.r)} ragu dari ${Math.round(x.n)} jawaban (nilainya dikurangi saat AI memilih pertanyaan)</li>`).join("")}</ul>` : ""}`;
  }
  $("#btnLupakan").addEventListener("click", () => {
    if (!confirmSederhana("btnLupakan")) return;
    belajar.lupakanPengalaman();
    if (window.DB && DB.daring()) DB.hapus("pengalaman").catch(() => {});
    renderAdmin(); toast("Pengalaman AI dihapus. AI kembali hanya memakai data pakar.");
  });

  $("#btnResetBelajar").addEventListener("click", () => {
    if (!confirmSederhana("btnResetBelajar")) return;
    belajar.hapusSemua(); renderAdmin(); toast("Data pembelajaran dihapus.");
  });

  /* =================== DATABASE: status & sinkronisasi =================== */
  const keRemote = (d) => ({
    bendaBaru: Object.fromEntries(d.bendaBaru.map((e) => [DB.kunciAman(e.kasusId + "__" + e.id), e])),
    koreksi: Object.fromEntries(d.koreksi.map((e) => [DB.kunciAman(e.bendaId + "__" + e.atributId + "__" + e.nilaiBaru), e]))
  });
  function tampilkanStatusDB() {
    const c = $("#chipDB"); if (!c || !window.DB) return;
    const peta = { firebase: ["● Database online", "online"], lokal: ["● Database uji (lokal)", "lokal"], offline: ["○ Offline", "offline"], menghubungkan: ["… menghubungkan", "offline"] };
    const [teks, kls] = peta[DB.mode] || peta.offline;
    c.textContent = teks; c.className = "chip db " + kls; c.title = DB.galat || "";
  }
  if (window.DB) {
    tampilkanStatusDB();
    DB.siap.then(async () => {
      tampilkanStatusDB();
      if (!DB.daring()) return;
      try {
        belajar.gabung(await DB.baca("pembelajaran"));
        await DB.tulis("pembelajaran", keRemote(belajar.data));
      } catch (e) { console.warn("Sinkron pembelajaran gagal", e); }
      belajar.onUbah = (d) => DB.tulis("pembelajaran", keRemote(d)).catch(() => {});
      // Pengalaman bersama: dengarkan perubahan dari semua perangkat
      try {
        const jauh = await DB.baca("pengalaman");
        if (!jauh && (belajar.pengalaman.ronde || 0) > 0) await DB.tulis("pengalaman", belajar.pengalaman);
      } catch (e) { /* abaikan */ }
      DB.dengar("pengalaman", (v) => { if (v) belajar.setPengalaman(v); });
    });
  }

  /* Dipakai Mode Kelas (js/kelas.js) */
  window.DetektifApp = {
    ke, toast, esc, persen, unduh, belajar, KB, catatStatistik, tampilkanCerita, ikonB, warnaKasus, opsiBelajar, rekamPengalaman,
    kasusById,
    poolUntuk: (kasusId) => kasusId === "arsip"
      ? belajar.terapkan(KB.kasus.flatMap((k) => k.benda), KB.kasus.map((k) => k.id))
      : belajar.terapkan(kasusById(kasusId).benda, [kasusId])
  };

  /* =================== MULAI =================== */
  document.querySelectorAll(".papan-hias .pin[data-ikon]").forEach((el) => {
    if (window.IKON && window.IKON[el.dataset.ikon]) el.innerHTML = window.ikonSVG(el.dataset.ikon);
  });
  perbaruiChip();
})();
