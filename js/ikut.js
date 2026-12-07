/* =====================================================================
 * HALAMAN MAHASISWA (HP) — Mode Kelas DICE
 * ---------------------------------------------------------------------
 * Mahasiswa hanya: bergabung ke ruang, melihat barang bukti rahasia,
 * dan mengirim suara. Tidak ada logika AI di halaman ini.
 * ===================================================================== */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const LABEL = { ya: "Ya", mungkin: "Mungkin", tidak_tahu: "Tidak Tahu", mungkin_tidak: "Mungkin Tidak", tidak: "Tidak" };
  let timerToast;
  const toast = (p) => { const t = $("#toast"); t.textContent = p; t.classList.add("tampil"); clearTimeout(timerToast); timerToast = setTimeout(() => t.classList.remove("tampil"), 2600); };

  const S_ = () => window.Suara || { benar() {}, salah() {}, menang() {}, kalah() {}, tuduh() {}, klik() {} };
  const S = { kode: null, pid: null, nama: "", ruang: null, berhenti: null, rondeTerlihat: null };

  // Isi otomatis dari tautan/QR
  const q = new URLSearchParams(location.search);
  if (q.get("kode")) $("#hpKode").value = q.get("kode").toUpperCase();
  try { $("#hpNama").value = localStorage.getItem("detektifAI_namaSaksi") || ""; } catch (e) { /* abaikan */ }

  function statusDB() {
    const c = $("#chipDB");
    const peta = { firebase: ["● Online", "online"], lokal: ["● Uji lokal", "lokal"], offline: ["○ Offline", "offline"] };
    const [t, k] = peta[DB.mode] || ["… menghubungkan", "offline"];
    c.textContent = t; c.className = "chip db " + k;
  }
  DB.siap.then(statusDB);

  const galat = (p) => { $("#hpGalat").textContent = p || ""; };

  $("#hpKode").addEventListener("input", (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""); });
  $("#btnGabung").addEventListener("click", gabung);
  $("#hpNama").addEventListener("keydown", (e) => { if (e.key === "Enter") gabung(); });

  async function gabung() {
    const kode = $("#hpKode").value.trim().toUpperCase();
    const nama = $("#hpNama").value.trim();
    if (kode.length !== 4) { galat("Kode ruang terdiri dari 4 karakter."); return; }
    if (nama.length < 2) { galat("Tulis namamu (minimal 2 huruf)."); return; }
    galat(""); $("#btnGabung").disabled = true; $("#btnGabung").textContent = "Menghubungkan…";
    try {
      await DB.siap;
      if (!DB.daring()) throw new Error("Tidak bisa terhubung ke database. Periksa internetmu.");
      const ruang = await DB.baca("ruang/" + kode);
      if (!ruang || ruang.status === "tutup") throw new Error("Ruang " + kode + " tidak ditemukan atau sudah ditutup.");
      const kunciPid = "detektifAI_pid_" + kode;
      let pid = null;
      try { pid = localStorage.getItem(kunciPid); } catch (e) { /* abaikan */ }
      if (!pid) { pid = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); try { localStorage.setItem(kunciPid, pid); } catch (e) { /* abaikan */ } }
      try { localStorage.setItem("detektifAI_namaSaksi", nama); } catch (e) { /* abaikan */ }
      const lama = (ruang.peserta || {})[pid];
      await DB.perbarui("ruang/" + kode + "/peserta/" + pid, { nama, gabung: lama ? lama.gabung : Date.now(), poin: lama ? (lama.poin || 0) : 0 });
      Object.assign(S, { kode, pid, nama });
      $("#hpGabung").hidden = true; $("#hpRuang").hidden = false;
      $("#hpKodeTampil").textContent = kode; $("#hpNamaTampil").textContent = nama;
      S.berhenti = DB.dengar("ruang/" + kode, render);
    } catch (e) {
      galat(e.message);
    } finally {
      $("#btnGabung").disabled = false; $("#btnGabung").textContent = "Masuk ruang →";
    }
  }

  $("#btnLihatRahasia").addEventListener("click", () => {
    const isi = $("#hpRahasiaIsi"); isi.hidden = !isi.hidden;
    $("#btnLihatRahasia").textContent = isi.hidden ? "👁 Lihat barang bukti rahasia" : "🙈 Sembunyikan";
  });

  function render(r) {
    S.ruang = r;
    if (!r || r.status === "tutup") {
      setStatus("Ruang ditutup", "Terima kasih sudah menjadi saksi!"); $("#hpJawab").hidden = true; return;
    }
    // Ronde baru: tampilkan ulang barang bukti
    if (S.rondeTerlihat !== r.ronde) {
      S.rondeTerlihat = r.ronde;
      $("#hpRahasiaIsi").hidden = true; $("#btnLihatRahasia").textContent = "👁 Lihat barang bukti rahasia";
      if (r.ronde > 1) toast("Ronde baru! Cek barang bukti rahasia yang baru.");
    }
    const rh = r.rahasia || {};
    $("#hpRahasiaIkon").innerHTML = window.ikonSVG ? window.ikonSVG(rh.svg, rh.ikon) : (rh.ikon || "❓");
    $("#hpRahasiaNama").textContent = rh.nama || "-";

    // Poin & peringkat
    const ps = Object.entries(r.peserta || {}).map(([pid, p]) => ({ pid, poin: p.poin || 0 })).sort((a, b) => b.poin - a.poin);
    const saya = ps.findIndex((p) => p.pid === S.pid);
    $("#hpPoin").textContent = saya >= 0 ? ps[saya].poin : 0;
    $("#hpPeringkat").textContent = saya >= 0 ? `${saya + 1}/${ps.length}` : "-";

    const j = $("#hpJawab");
    if (r.status !== "selesai" && S.masukanRonde !== undefined && S.masukanRonde !== r.ronde) $("#hpMasukan").innerHTML = "";
    if (r.status === "lobi") {
      j.hidden = true;
      setStatus(`Ronde ${r.ronde || 1} · ${r.kasusNama || ""}`, "Lihat barang bukti rahasiamu, lalu tunggu moderator memulai interogasi.");
    } else if (r.status === "tanya" && r.pertanyaan) {
      const p = r.pertanyaan;
      setStatus(`Pertanyaan ${p.ke} dari maks. ${p.batas}`, p.teks);
      j.hidden = false;
      const pilihan = ((r.suara || {})[p.id] || {})[S.pid];
      j.querySelectorAll(".jwb").forEach((b) => b.classList.toggle("dipilih", b.dataset.jawab === pilihan));
      $("#hpTerkirim").textContent = pilihan ? `Terkirim: ${LABEL[pilihan]}. Kamu masih bisa mengganti sebelum dikunci.` : "Pilih jawabanmu.";
    } else if (r.status === "tuduh" && r.tuduhan) {
      j.hidden = true;
      const t = r.tuduhan;
      const kunciV = t.id + ":" + t.vonis;
      if (S.vonisTerakhir !== kunciV) {
        S.vonisTerakhir = kunciV;
        if (t.vonis === "benar") S_().benar(); else if (t.vonis === "salah") S_().salah(); else S_().tuduh();
      }
      const v = t.vonis === "benar" ? " ✔ BENAR!" : t.vonis === "salah" ? " ✘ SALAH" : "";
      setStatus(`Detektif menuduh (tebakan ke-${t.keKe})`, `${t.nama}${v}`);
    } else if (r.status === "selesai" && r.hasil) {
      j.hidden = true;
      if (window.Masukan && S.masukanRonde !== r.ronde) {
        S.masukanRonde = r.ronde;
        window.Masukan.pasang($("#hpMasukan"), {
          sumber: "kelas", ruang: S.kode, kasus: r.kasusId, kesulitan: r.kesulitan, berhasil: !!r.hasil.menang,
          barangBukti: r.hasil.barangBukti, jumlahPertanyaan: r.hasil.jumlahPertanyaan
        });
      }
      const h = r.hasil;
      setStatus(h.menang ? "KASUS TERPECAHKAN" : "KASUS BELUM TERPECAHKAN",
        `${h.menang ? "DICE menemukan" : "DICE gagal menemukan"} ${h.barangBukti} (${h.jumlahPertanyaan} pertanyaan). Poinmu: ${saya >= 0 ? ps[saya].poin : 0}.`);
    }
  }
  function setStatus(label, teks) { $("#hpLabel").textContent = label; $("#hpTeks").textContent = teks; }

  $("#hpJawab").addEventListener("click", async (e) => {
    const b = e.target.closest("[data-jawab]");
    if (!b || !S.ruang || S.ruang.status !== "tanya" || !S.ruang.pertanyaan) return;
    const qid = S.ruang.pertanyaan.id;
    try {
      S_().klik();
      await DB.tulis(`ruang/${S.kode}/suara/${qid}/${S.pid}`, b.dataset.jawab);
      if (navigator.vibrate) navigator.vibrate(30);
    } catch (err) { toast("Gagal mengirim suara. Coba lagi."); }
  });
})();
