/* =====================================================================
 * MODE KELAS (MODERATOR) — DICE
 * ---------------------------------------------------------------------
 * Layar proyektor moderator. Modul AI berjalan DI SINI (browser
 * moderator). Mahasiswa hanya mengirim suara lewat database.
 *
 * Struktur data di database:
 *   ruang/{KODE}/
 *     kasusId, kasusNama, kesulitan, dibuat, ronde
 *     status      : "lobi" | "tanya" | "tuduh" | "selesai" | "tutup"
 *     rahasia     : {id, nama, ikon}    ← hanya ditampilkan di HP mahasiswa
 *     pertanyaan  : {id, ke, batas, teks, atributId}
 *     tuduhan     : {id, nama, ikon, alasan, keKe, vonis}
 *     hasil       : {menang, jumlahPertanyaan, jumlahTebakan}
 *     peserta/{pid}: {nama, gabung, poin}
 *     suara/{idPertanyaan}/{pid}: "ya" | "mungkin" | "tidak_tahu" | "mungkin_tidak" | "tidak"
 *
 * Voting → certainty factor:
 *   CF = rata-rata nilai semua suara (Ya +1, Mungkin +0,5, Tidak Tahu 0,
 *        Mungkin Tidak −0,5, Tidak −1), lalu dikirim ke Modul AI.
 * ===================================================================== */
(function () {
  "use strict";
  const A = window.DetektifApp;
  if (!A || !window.DB) return;
  const { KB, esc, persen, toast, ikonB } = A;
  const ATURAN = window.ATURAN_AI;
  const NILAI = ATURAN.nilaiJawaban, LABEL = ATURAN.labelJawaban;
  const URUTAN = ["ya", "mungkin", "tidak_tahu", "mungkin_tidak", "tidak"];
  const $ = (s) => document.querySelector(s);
  const JEDA_VONIS = 2600;
  const S_ = () => window.Suara || { benar() {}, salah() {}, menang() {}, kalah() {}, tuduh() {}, klik() {} };

  const K = {
    kode: null, ai: null, pool: [], rahasia: null, kasusId: null, kesulitan: "normal",
    ruang: null, berhenti: null, qid: null, mengunci: false, autoUntuk: null, distribusi: []
  };

  /* ---------------- Persiapan ---------------- */
  function isiPersiapan() {
    const pk = $("#kelasKasus");
    if (!pk.options.length) {
      pk.innerHTML = KB.kasus.map((k) => `<option value="${k.id}">${esc(k.nama)}</option>`).join("") + `<option value="arsip">Mode Arsip (semua kasus)</option>`;
      pk.addEventListener("change", isiRahasia);
    }
    isiRahasia();
    const w = $("#kelasPeringatanDB");
    DB.siap.then(() => {
      if (DB.daring()) { w.hidden = true; $("#btnBuatRuang").disabled = false; }
      else {
        w.hidden = false; $("#btnBuatRuang").disabled = true;
        w.innerHTML = `⚠️ Mode Kelas butuh database online. ${esc(DB.galat || "")}<br><span class="redup kecil">Mode biasa tetap bisa dimainkan tanpa database.</span>`;
      }
    });
  }
  function isiRahasia() {
    const pool = A.poolUntuk($("#kelasKasus").value);
    $("#kelasRahasia").innerHTML = `<option value="__acak">🎲 Pilih acak oleh sistem</option>` +
      pool.map((b) => `<option value="${b.id}">${b.ikon} ${esc(b.nama)}</option>`).join("");
  }
  document.addEventListener("layar", (e) => { if (e.detail === "kelas-siap") isiPersiapan(); });

  const HURUF = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const kodeAcak = () => Array.from({ length: 4 }, () => HURUF[Math.floor(Math.random() * HURUF.length)]).join("");

  function pilihRahasia() {
    const v = $("#kelasRahasia").value;
    const b = v === "__acak" ? K.pool[Math.floor(Math.random() * K.pool.length)] : K.pool.find((x) => x.id === v);
    return { id: b.id, nama: b.nama, ikon: b.ikon, svg: b.svg || null };
  }

  $("#btnBuatRuang").addEventListener("click", async () => {
    await DB.siap;
    if (!DB.daring()) { toast("Database belum terhubung."); return; }
    $("#btnBuatRuang").disabled = true;
    try {
      let kode;
      for (let i = 0; i < 8; i++) { kode = kodeAcak(); if (!(await DB.baca("ruang/" + kode))) break; }
      K.kode = kode;
      K.kasusId = $("#kelasKasus").value;
      K.kesulitan = $("#kelasKesulitan").value;
      K.pool = A.poolUntuk(K.kasusId);
      K.rahasia = pilihRahasia();
      const nama = K.kasusId === "arsip" ? "Mode Arsip (semua kasus)" : A.kasusById(K.kasusId).nama;
      await DB.tulis("ruang/" + kode, {
        kasusId: K.kasusId, kasusNama: nama, kesulitan: K.kesulitan, dibuat: Date.now(),
        ronde: 1, status: "lobi", rahasia: K.rahasia, jumlahKandidat: K.pool.length
      });
      siapkanLayarRuang(nama);
      A.ke("kelas-ruang");
    } catch (e) {
      toast("Gagal membuat ruang: " + e.message, 4000);
    } finally { $("#btnBuatRuang").disabled = false; }
  });

  /* ---------------- Layar ruang ---------------- */
  function tautanIkut() {
    const u = new URL("ikut.html", location.href);
    u.search = ""; u.hash = "";
    u.searchParams.set("kode", K.kode);
    if (DB.mode === "lokal") u.searchParams.set("db", "lokal");
    return u.toString();
  }
  function siapkanLayarRuang(nama) {
    $("#kelasKode").textContent = K.kode;
    const t = tautanIkut();
    const a = $("#kelasTautan"); a.href = t; a.textContent = t.replace(/^https?:\/\//, "").replace(/\?.*$/, "");
    $("#kelasInfoKasus").textContent = `${nama} · ${K.kesulitan} · ${K.pool.length} kandidat`;
    const qr = $("#kelasQR");
    qr.hidden = false; qr.onerror = () => { qr.hidden = true; };
    qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=6&data=" + encodeURIComponent(t);
    tampil("lobi");
    setGelembung("Menunggu peserta…", "Minta mahasiswa membuka tautan atau scan QR, lalu masukkan kode " + K.kode + ".");
    $("#kRiwayat").innerHTML = ""; $("#kAlasan").textContent = "-"; $("#kCuriga").innerHTML = "";
    $("#kAktif").textContent = K.pool.length; $("#kCoret").textContent = 0;
    $("#kHitungKe").textContent = 0; $("#kHitungTebakan").textContent = 0;
    $("#kHitungBatas").textContent = ATURAN.batasPertanyaan[K.kesulitan];
    $("#kBarProgres").style.width = "0%";
    if (K.berhenti) K.berhenti();
    K.berhenti = DB.dengar("ruang/" + K.kode, (r) => { K.ruang = r || {}; perbaruiLangsung(); });
  }

  function tampil(bagian) {
    ["lobi", "voting", "tuduh", "selesai"].forEach((b) => {
      const el = $("#k" + b.charAt(0).toUpperCase() + b.slice(1));
      if (el) el.hidden = b !== bagian;
    });
  }
  function setGelembung(label, teks) {
    $("#kLabel").textContent = label; $("#kTeks").textContent = teks;
    const g = $("#kGelembung"); g.classList.remove("ketik"); void g.offsetWidth; g.classList.add("ketik");
  }

  const pesertaArr = () => Object.entries((K.ruang && K.ruang.peserta) || {}).map(([pid, p]) => ({ pid, ...p }));
  const suaraSaatIni = () => (K.qid && K.ruang && K.ruang.suara && K.ruang.suara[K.qid]) || {};

  function perbaruiLangsung() {
    const ps = pesertaArr();
    $("#kelasJumlah").textContent = ps.length;
    const urut = ps.sort((a, b) => (b.poin || 0) - (a.poin || 0) || (a.gabung || 0) - (b.gabung || 0));
    $("#kelasPapanSkor").innerHTML = urut.length
      ? urut.slice(0, 12).map((p, i) => `<li><span class="peringkat">${i + 1}</span><span class="nm">${esc(p.nama || "?")}</span><b>${p.poin || 0}</b></li>`).join("") +
        (urut.length > 12 ? `<li class="redup kecil">+${urut.length - 12} peserta lain</li>` : "")
      : `<li class="redup kecil">Belum ada peserta.</li>`;
    if (K.ruang && K.ruang.status === "lobi") $("#btnMulaiKelas").disabled = ps.length === 0;
    renderSuara();
  }

  function hitungSuara() {
    const s = suaraSaatIni();
    const jumlah = Object.fromEntries(URUTAN.map((k) => [k, 0]));
    Object.values(s).forEach((k) => { if (k in jumlah) jumlah[k] += 1; });
    const n = Object.values(jumlah).reduce((a, b) => a + b, 0);
    const cf = n ? URUTAN.reduce((t, k) => t + jumlah[k] * NILAI[k], 0) / n : 0;
    return { jumlah, n, cf };
  }

  function renderSuara() {
    if (!K.qid || !K.ruang || K.ruang.status !== "tanya") return;
    const { jumlah, n, cf } = hitungSuara();
    const total = pesertaArr().length;
    $("#kSuaraMasuk").textContent = n; $("#kSuaraTotal").textContent = total;
    const maks = Math.max(1, ...Object.values(jumlah));
    $("#kBarSuara").innerHTML = URUTAN.map((k) => `
      <div class="bs ${k}">
        <span class="bs-label">${LABEL[k]}</span>
        <span class="bs-trek"><i style="width:${(jumlah[k] / maks) * 100}%"></i></span>
        <b>${jumlah[k]}</b>
      </div>`).join("") +
      `<p class="cf-langsung">Certainty factor kelas saat ini: <b>${cf >= 0 ? "+" : ""}${cf.toFixed(2)}</b> <span class="redup">(${n} suara)</span></p>`;
    if ($("#kAutoKunci").checked && total > 0 && n >= total && !K.mengunci && K.autoUntuk !== K.qid) {
      const q = K.autoUntuk = K.qid;
      setTimeout(() => { if (K.qid === q) kunciSuara(); }, 1200);
    }
  }

  /* ---------------- Alur interogasi ---------------- */
  $("#btnMulaiKelas").addEventListener("click", () => mulaiRonde());
  $("#btnCeritaKelas").addEventListener("click", () => {
    A.tampilkanCerita(K.kasusId, () => A.ke("kelas-ruang"), { labelAkhir: "Kembali ke ruang kelas →" });
  });

  function mulaiRonde() {
    K.ai = new window.ModulAI(KB.atribut);
    // Modul AI hanya menerima kandidat & opsi, BUKAN barang bukti rahasia
    K.ai.mulaiRonde(K.pool, { kesulitan: K.kesulitan, modePembanding: false, ...A.opsiBelajar() });
    K.distribusi = [];
    $("#kRiwayat").innerHTML = "";
    $("#kHitungBatas").textContent = K.ai.batas;
    lanjut();
  }

  function renderCatatan() {
    const p = K.ai.ambilPenjelasan();
    $("#kAlasan").textContent = p.alasanPertanyaan || "-";
    $("#kCuriga").innerHTML = p.kecurigaan.map((k) =>
      `<li><span class="ik-curiga">${ikonB(k)}</span><span>${esc(k.nama)}<div class="bar"><i style="width:${Math.round((k.posterior ?? k.kecocokan) * 100)}%"></i></div></span><span class="pct" title="Peluang Bayes; kecocokan ${persen(k.kecocokan)}">${persen(k.posterior ?? k.kecocokan)}</span></li>`).join("");
    $("#kAktif").textContent = p.jumlahAktif; $("#kCoret").textContent = p.jumlahDicoret;
    $("#kHitungKe").textContent = K.ai.riwayat.length; $("#kHitungTebakan").textContent = K.ai.jumlahTebakan;
    $("#kBarProgres").style.width = Math.min(100, (K.ai.riwayat.length / K.ai.batas) * 100) + "%";
  }

  async function lanjut() {
    const l = K.ai.langkah();
    renderCatatan();
    if (l.jenis === "tanya") {
      K.qid = "q" + K.ai.riwayat.length + "_" + Date.now().toString(36);
      K.mengunci = false;
      tampil("voting");
      setGelembung(`Pertanyaan ${l.ke} dari maks. ${l.batas}`, l.atribut.tanya);
      await DB.perbarui("ruang/" + K.kode, {
        status: "tanya", tuduhan: null,
        pertanyaan: { id: K.qid, ke: l.ke, batas: l.batas, teks: l.atribut.tanya, atributId: l.atribut.id }
      });
      renderSuara();
    } else if (l.jenis === "tebak") {
      S_().tuduh();
      K.qid = null;
      tampil("tuduh");
      setGelembung("Detektif menyimpulkan:", "Saya rasa saya sudah tahu…");
      $("#kTuduhIkon").innerHTML = ikonB(l.benda); $("#kTuduhNama").textContent = l.benda.nama;
      $("#kTuduhAlasan").textContent = `Tebakan ke-${l.keKe}. ${l.alasan}`;
      $("#kAlasan").textContent = "Mengapa menuduh sekarang: " + l.alasan;
      $("#kVonis").className = "vonis"; $("#kVonis").textContent = "Mencocokkan dengan barang bukti…";
      const tid = "t" + l.keKe + "_" + Date.now().toString(36);
      await DB.perbarui("ruang/" + K.kode, {
        status: "tuduh",
        tuduhan: { id: tid, nama: l.benda.nama, ikon: l.benda.ikon, svg: l.benda.svg || null, alasan: l.alasan, keKe: l.keKe, vonis: "menunggu" }
      });
      // Mesin permainan (bukan AI) yang mencocokkan dengan barang bukti rahasia
      const benar = l.benda.id === K.rahasia.id;
      setTimeout(async () => {
        $("#kVonis").className = "vonis " + (benar ? "benar" : "salah");
        $("#kVonis").textContent = benar ? "✔ BENAR! Itu barang buktinya." : `✘ SALAH. Bukan ${l.benda.nama}.`;
        benar ? S_().benar() : S_().salah();
        await DB.perbarui("ruang/" + K.kode + "/tuduhan", { vonis: benar ? "benar" : "salah" });
        if (benar) setTimeout(() => selesai(true), 1400);
        else { K.ai.tolakTebakan(l.benda.id); setTimeout(lanjut, JEDA_VONIS); }
      }, 1600);
    } else {
      selesai(false, l.alasan);
    }
  }

  async function kunciSuara() {
    if (K.mengunci || !K.qid || !K.ai || !K.ai.pertanyaanAktif) return;
    K.mengunci = true;
    S_().klik();
    const a = K.ai.pertanyaanAktif;
    const { jumlah, n, cf } = hitungSuara();
    const suara = suaraSaatIni();
    // Poin "Saksi Terpercaya": suara yang searah dengan fakta barang bukti
    const fakta = (K.pool.find((b) => b.id === K.rahasia.id) || { benar: [] }).benar.includes(a.id);
    const tambahan = {};
    Object.entries(suara).forEach(([pid, k]) => {
      const v = NILAI[k];
      if ((v > 0 && fakta) || (v < 0 && !fakta)) {
        const p = (K.ruang.peserta || {})[pid];
        if (p) tambahan["peserta/" + pid + "/poin"] = (p.poin || 0) + 1;
      }
    });
    K.distribusi.push({ atributId: a.id, jumlah, n, cf, fakta });
    K.ai.kirimJawaban(a.id, cf);
    const r = K.ai.riwayat[K.ai.riwayat.length - 1];
    $("#kRiwayat").insertAdjacentHTML("beforeend",
      `<li>${esc(a.tanya.replace(/^Apakah benda itu /, "").replace(/\?$/, ""))}: <span class="j">${r.label}</span> <span class="redup">(${n} suara, ${r.aktifSebelum}→${r.aktifSesudah})</span></li>`);
    $("#kRiwayat").scrollTop = 1e6;
    K.qid = null;
    setGelembung("Detektif mencatat…", n ? `Kelas menjawab dengan CF ${cf >= 0 ? "+" : ""}${cf.toFixed(2)}. Hmm… menarik.` : "Tidak ada suara. Saya anggap 'Tidak Tahu'.");
    try { if (Object.keys(tambahan).length) await DB.perbarui("ruang/" + K.kode, tambahan); } catch (e) { /* abaikan */ }
    setTimeout(lanjut, 900);
  }
  $("#btnKunciSuara").addEventListener("click", () => kunciSuara());

  async function selesai(menang, alasan) {
    setTimeout(() => (menang ? S_().menang() : S_().kalah()), menang ? 1700 : 300);
    if (window.EfekHasil) {
      const bAsli = K.pool.find((x) => x.id === K.rahasia.id) || K.rahasia;
      window.EfekHasil.tampilkan({
        menang, benda: bAsli,
        ringkas: menang ? `Berkat kesaksian ${Object.keys((K.ruang && K.ruang.peserta) || {}).length} saksi, DICE menebak dalam <b>${K.ai.riwayat.length}</b> pertanyaan.`
                        : `DICE belum berhasil kali ini, tapi ia sudah belajar dari jawaban kalian.`
      });
    }
    tampil("selesai");
    const cap = $("#kStempel");
    cap.textContent = menang ? "KASUS TERPECAHKAN" : "KASUS BELUM TERPECAHKAN";
    cap.classList.toggle("kalah", !menang);
    setGelembung(menang ? "Detektif tersenyum:" : "Detektif menyerah:", menang ? `Barang buktinya ${K.rahasia.nama}. Terima kasih, para saksi!` : `Saya gagal. Barang buktinya ternyata ${K.rahasia.nama}.`);
    $("#kRingkas").innerHTML = menang
      ? `DICE menemukan <b class="ikon-sebaris">${ikonB(K.rahasia, "kecil")} ${esc(K.rahasia.nama)}</b> dalam <b>${K.ai.riwayat.length}</b> pertanyaan dan <b>${K.ai.jumlahTebakan}</b> tebakan, dari ${K.pool.length} kandidat.`
      : `DICE gagal menemukan <b class="ikon-sebaris">${ikonB(K.rahasia, "kecil")} ${esc(K.rahasia.nama)}</b>. ${esc(alasan || "")}`;
    const rantai = K.ai.rantaiDeduksi(K.rahasia.id);
    $("#kTabelRantai tbody").innerHTML = rantai.map((r, i) => {
      const d = K.distribusi[i] || { jumlah: {}, n: 0 };
      const ringkas = URUTAN.filter((k) => d.jumlah[k]).map((k) => `${LABEL[k]} ${d.jumlah[k]}`).join(" · ") || "-";
      return `<tr><td class="num">${i + 1}</td><td>${esc(r.atribut.tanya)}</td><td class="kecil">${ringkas}</td>
        <td class="num">${(d.cf >= 0 ? "+" : "") + (d.cf || 0).toFixed(2)}</td><td>${r.nilaiBenda}</td>
        <td class="st-${r.status}">${r.status === "cocok" ? "✓ cocok" : r.status === "bertentangan" ? "✗ bertentangan" : "· netral"}</td></tr>`;
    }).join("");
    // AI belajar dari jawaban seluruh kelas
    A.rekamPengalaman(K.rahasia.id, K.ai.riwayat);
    const ps = pesertaArr();
    A.catatStatistik({
      sumber: "kelas", ruang: K.kode, waktu: new Date().toISOString(),
      kasus: K.kasusId, kesulitan: K.kesulitan, modeAI: "heuristik",
      jumlahKandidat: K.pool.length, jumlahPertanyaan: K.ai.riwayat.length, jumlahTebakan: K.ai.jumlahTebakan,
      berhasil: menang, barangBukti: K.rahasia.nama, bendaBaru: false,
      tebakanAkhir: K.ai.tebakanTerakhir ? K.ai.tebakanTerakhir.benda.nama : "-",
      jumlahPeserta: ps.length
    });
    try {
      await DB.perbarui("ruang/" + K.kode, {
        status: "selesai", pertanyaan: null,
        hasil: { menang, jumlahPertanyaan: K.ai.riwayat.length, jumlahTebakan: K.ai.jumlahTebakan, barangBukti: K.rahasia.nama }
      });
    } catch (e) { /* abaikan */ }
  }

  $("#btnRondeBaru").addEventListener("click", async () => {
    K.pool = A.poolUntuk(K.kasusId);
    const lama = K.rahasia.id;
    const sisa = K.pool.filter((b) => b.id !== lama);
    const b = sisa[Math.floor(Math.random() * sisa.length)];
    K.rahasia = { id: b.id, nama: b.nama, ikon: b.ikon, svg: b.svg || null };
    await DB.perbarui("ruang/" + K.kode, {
      status: "lobi", rahasia: K.rahasia, ronde: ((K.ruang && K.ruang.ronde) || 1) + 1,
      pertanyaan: null, tuduhan: null, hasil: null, suara: null
    });
    $("#kRiwayat").innerHTML = ""; $("#kAlasan").textContent = "-"; $("#kCuriga").innerHTML = "";
    tampil("lobi");
    setGelembung("Ronde baru", "Barang bukti baru sudah dikirim ke HP mahasiswa (dipilih acak). Klik Mulai Interogasi.");
  });

  $("#btnTutupRuang").addEventListener("click", async () => {
    try { await DB.perbarui("ruang/" + K.kode, { status: "tutup" }); } catch (e) { /* abaikan */ }
    if (K.berhenti) K.berhenti();
    K.kode = null;
    A.ke("menu");
    toast("Ruang ditutup.");
  });
})();
