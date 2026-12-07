/* =====================================================================
 * MASUKAN PEMAIN — DICE
 * ---------------------------------------------------------------------
 * Formulir singkat setelah permainan selesai. Disimpan ke database
 * bersama (Firebase: masukan/) bila terhubung; bila tidak, disimpan
 * di browser lalu dikirim otomatis saat database tersedia kembali.
 *
 *   Masukan.pasang(wadahEl, konteks)   → tampilkan formulir
 *   Masukan.ambilSemua()                → Promise<[masukan]>
 *   Masukan.hapusSemua()                → Promise
 * ===================================================================== */
(function () {
  "use strict";
  const KUNCI_ANTRE = "detektifAI_masukan_antre_v1";
  const KUNCI_LOKAL = "detektifAI_masukan_v1";
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const baca = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
  const tulis = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* abaikan */ } };

  const LABEL = [
    { id: "seru", teks: "🎉 Seru" },
    { id: "pintar", teks: "🧠 DICE pintar" },
    { id: "cerita_menarik", teks: "📖 Ceritanya menarik" },
    { id: "penjelasan_jelas", teks: "💡 Penjelasannya jelas" },
    { id: "terlalu_lama", teks: "🐢 Terlalu banyak pertanyaan" },
    { id: "pertanyaan_bingung", teks: "🤔 Ada pertanyaan membingungkan" },
    { id: "tebakan_aneh", teks: "❓ Tebakannya aneh" },
    { id: "tampilan", teks: "🎨 Tampilannya bagus" }
  ];
  const SKALA = [
    { id: "nilai", teks: "Secara keseluruhan, seberapa seru permainannya?" },
    { id: "mudahDipahami", teks: "Penjelasan DICE (Buku Catatan & Rantai Deduksi) mudah dipahami" },
    { id: "terasaPintar", teks: "DICE terasa pintar saat menebak" }
  ];

  async function kirim(rec) {
    const lokal = baca(KUNCI_LOKAL); lokal.push(rec); tulis(KUNCI_LOKAL, lokal.slice(-200));
    try {
      await window.DB.siap;
      if (window.DB.daring()) { await window.DB.tambah("masukan", rec); return "database"; }
    } catch (e) { /* jatuh ke antrean */ }
    const antre = baca(KUNCI_ANTRE); antre.push(rec); tulis(KUNCI_ANTRE, antre);
    return "antre";
  }

  // Kirim masukan yang tertunda saat database sudah tersedia
  if (window.DB) window.DB.siap.then(async () => {
    if (!window.DB.daring()) return;
    const antre = baca(KUNCI_ANTRE); if (!antre.length) return;
    const sisa = [];
    for (const r of antre) { try { await window.DB.tambah("masukan", r); } catch (e) { sisa.push(r); } }
    tulis(KUNCI_ANTRE, sisa);
  });

  function pasang(wadah, konteks) {
    if (!wadah) return;
    const st = { nilai: 0, mudahDipahami: 0, terasaPintar: 0, label: new Set() };
    const bintang = (id) => `<span class="bintang" data-skala="${id}">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-n="${n}" aria-label="${n} dari 5">★</button>`).join("")}</span>`;
    wadah.innerHTML = `
      <div class="masukan">
        <h3>💬 Bagaimana pengalamanmu?</h3>
        <p class="redup kecil">Masukanmu membantu kami memperbaiki DICE. Hanya butuh 20 detik.</p>
        ${SKALA.map((s) => `<div class="baris-skala"><span>${esc(s.teks)}</span>${bintang(s.id)}</div>`).join("")}
        <div class="chip-pilih">${LABEL.map((l) => `<button type="button" data-label="${l.id}">${l.teks}</button>`).join("")}</div>
        <textarea id="masukanTeks" maxlength="500" rows="3" placeholder="Saran atau komentar (opsional)…"></textarea>
        <div class="baris-input">
          <input type="text" id="masukanNama" maxlength="30" placeholder="Nama (opsional)">
          <button type="button" class="btn btn-utama" id="btnKirimMasukan">Kirim masukan</button>
        </div>
        <p class="galat" id="masukanGalat"></p>
      </div>`;
    try { wadah.querySelector("#masukanNama").value = localStorage.getItem("detektifAI_namaSaksi") || ""; } catch (e) { /* abaikan */ }
    wadah.querySelectorAll(".bintang").forEach((el) => {
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button[data-n]"); if (!b) return;
        const n = +b.dataset.n; st[el.dataset.skala] = n;
        el.querySelectorAll("button").forEach((x) => x.classList.toggle("nyala", +x.dataset.n <= n));
      });
    });
    wadah.querySelector(".chip-pilih").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-label]"); if (!b) return;
      const id = b.dataset.label;
      st.label.has(id) ? st.label.delete(id) : st.label.add(id);
      b.classList.toggle("nyala", st.label.has(id));
    });
    wadah.querySelector("#btnKirimMasukan").addEventListener("click", async () => {
      if (!st.nilai) { wadah.querySelector("#masukanGalat").textContent = "Beri bintang untuk pertanyaan pertama dulu, ya."; return; }
      const tombol = wadah.querySelector("#btnKirimMasukan"); tombol.disabled = true; tombol.textContent = "Mengirim…";
      const rec = {
        waktu: new Date().toISOString(),
        nilai: st.nilai, mudahDipahami: st.mudahDipahami || null, terasaPintar: st.terasaPintar || null,
        label: [...st.label],
        komentar: wadah.querySelector("#masukanTeks").value.trim().slice(0, 500),
        nama: wadah.querySelector("#masukanNama").value.trim().slice(0, 30),
        ...(konteks || {})
      };
      const hasil = await kirim(rec);
      wadah.innerHTML = `<div class="masukan terima-kasih"><h3>🙏 Terima kasih!</h3><p>${hasil === "database"
        ? "Masukanmu sudah tersimpan."
        : "Masukanmu disimpan sementara di perangkat ini dan akan dikirim otomatis saat database tersambung."}</p></div>`;
    });
  }

  async function ambilSemua() {
    try {
      await window.DB.siap;
      if (window.DB.daring()) return Object.values((await window.DB.baca("masukan")) || {});
    } catch (e) { /* jatuh ke lokal */ }
    return baca(KUNCI_LOKAL);
  }
  async function hapusSemua() {
    tulis(KUNCI_LOKAL, []); tulis(KUNCI_ANTRE, []);
    try { if (window.DB.daring()) await window.DB.hapus("masukan"); } catch (e) { /* abaikan */ }
  }

  window.Masukan = { pasang, ambilSemua, hapusSemua, LABEL, SKALA };
})();
