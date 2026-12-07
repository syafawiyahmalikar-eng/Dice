/* =====================================================================
 * LAYAR SAMBUTAN — DICE
 * ---------------------------------------------------------------------
 * Muncul sekali per sesi browser saat web dibuka. Tombol "Masuk"
 * sekaligus mengaktifkan musik latar & efek suara (browser hanya
 * mengizinkan audio setelah ada klik dari pengguna).
 * Tambahkan ?sambutan=1 di alamat untuk memaksa tampil lagi.
 * ===================================================================== */
(function () {
  "use strict";
  const KUNCI = "dice_sambutan_dilihat";
  const paksa = /[?&]sambutan=1\b/.test(location.search);
  let sudah = false;
  try { sudah = sessionStorage.getItem(KUNCI) === "1"; } catch (e) { /* abaikan */ }
  if (sudah && !paksa) return;

  const ikon = (k) => (window.ikonSVG ? window.ikonSVG(k) : "");
  const el = document.createElement("div");
  el.className = "sambutan";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Selamat datang di DICE");
  el.innerHTML = `
    <div class="sb-sorot"></div>
    <div class="sb-garis-polisi"><span>${"TKP · JANGAN MELEWATI GARIS · ".repeat(16)}</span></div>
    <div class="sb-isi">
      <div class="sb-ikon sb-ikon-1">${ikon("gi:magnifying-glass")}</div>
      <div class="sb-ikon sb-ikon-2">${ikon("mdi:fingerprint")}</div>
      <div class="sb-ikon sb-ikon-3">${ikon("gi:handcuffs")}</div>
      <p class="sb-welcome"><span>W</span><span>E</span><span>L</span><span>C</span><span>O</span><span>M</span><span>E</span>&nbsp;<span>T</span><span>O</span></p>
      <h1 class="sb-judul"><span>D</span><span>I</span><span>C</span><span>E</span></h1>
      <p class="sb-kepanjangan">Detective Investigation &amp; Clue Exploration</p>
      <p class="sb-tagline">Enam kasus. Seratus delapan puluh barang bukti. Satu detektif AI yang makin cerdas setiap kali kamu bersaksi.</p>
      <button class="btn btn-utama sb-tombol" type="button">🔍 Masuk ke Markas Detektif</button>
      <p class="sb-catatan">🎵 Musik &amp; efek suara akan menyala · bisa dimatikan di pojok kanan atas</p>
    </div>
    <div class="sb-stempel">CONFIDENTIAL</div>`;
  document.body.appendChild(el);
  document.documentElement.classList.add("sambutan-terbuka");

  function tutup() {
    try { sessionStorage.setItem(KUNCI, "1"); } catch (e) { /* abaikan */ }
    if (window.Suara) { try { (window.Suara.masuk || window.Suara.menang).call(window.Suara); } catch (e) { /* abaikan */ } }
    el.classList.add("keluar");
    document.documentElement.classList.remove("sambutan-terbuka");
    setTimeout(() => el.remove(), 900);
  }
  el.querySelector(".sb-tombol").addEventListener("click", tutup);
  document.addEventListener("keydown", function k(e) {
    if (!document.body.contains(el)) { document.removeEventListener("keydown", k); return; }
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); tutup(); }
  });
  setTimeout(() => { const b = el.querySelector(".sb-tombol"); if (b) b.focus({ preventScroll: true }); }, 2600);
})();
