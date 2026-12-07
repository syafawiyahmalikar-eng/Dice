/* =====================================================================
 * ANIMASI HASIL KASUS — DICE
 * ---------------------------------------------------------------------
 * Layar penuh sesaat setelah ronde selesai:
 *   - TERPECAHKAN  : lampu sorot, kartu barang bukti berputar masuk,
 *                    borgol "klik", stempel CASE CLOSED, konfeti.
 *   - TIDAK        : layar meredup, hujan, glitch merah, berkas robek,
 *                    stempel COLD CASE, barang bukti sebenarnya terungkap.
 * Klik / Enter / Esc untuk melanjutkan; tertutup otomatis setelah ±5 detik.
 *
 *   EfekHasil.tampilkan({ menang, benda: {nama, svg, ikon}, ringkas, onSelesai })
 * ===================================================================== */
(function () {
  "use strict";
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ikon = (k, e) => (window.ikonSVG ? window.ikonSVG(k, e) : (e || "❓"));
  const kurangiGerak = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function tampilkan(o) {
    const menang = !!o.menang, b = o.benda || {};
    const el = document.createElement("div");
    el.className = "efek-hasil " + (menang ? "eh-menang" : "eh-kalah");
    el.setAttribute("role", "dialog");
    el.innerHTML = menang ? `
      <canvas class="eh-kanvas"></canvas>
      <div class="eh-sorot"></div>
      <div class="eh-isi">
        <p class="eh-atas">DICE MENGIDENTIFIKASI BARANG BUKTI</p>
        <div class="eh-kartu"><div class="eh-kartu-dalam">
          <span class="eh-tag">BARANG BUKTI</span>
          <span class="eh-ikon">${ikon(b.svg, b.ikon)}</span>
          <span class="eh-nama">${esc(b.nama || "-")}</span>
        </div></div>
        <div class="eh-borgol">${ikon("gi:handcuffs")}</div>
        <h2 class="eh-judul">KASUS TERPECAHKAN</h2>
        <p class="eh-ringkas">${o.ringkas || ""}</p>
      </div>
      <div class="eh-stempel">CASE CLOSED</div>
      <p class="eh-lanjut">Klik untuk melihat laporan kasus →</p>` : `
      <canvas class="eh-kanvas"></canvas>
      <div class="eh-alarm"></div>
      <div class="eh-isi">
        <p class="eh-atas">LAPORAN INVESTIGASI</p>
        <h2 class="eh-judul" data-teks="KASUS BELUM TERPECAHKAN">KASUS BELUM TERPECAHKAN</h2>
        <div class="eh-berkas">
          <div class="eh-sobek eh-sobek-kiri"><span>?</span></div>
          <div class="eh-sobek eh-sobek-kanan"><span>?</span></div>
          <div class="eh-ungkap">
            <span class="eh-ungkap-label">BARANG BUKTI SEBENARNYA</span>
            <span class="eh-ikon">${ikon(b.svg, b.ikon)}</span>
            <span class="eh-nama">${esc(b.nama || "-")}</span>
          </div>
        </div>
        <p class="eh-ringkas">${o.ringkas || "DICE akan belajar dari kasus ini."}</p>
      </div>
      <div class="eh-stempel">COLD CASE</div>
      <p class="eh-lanjut">Klik untuk melihat laporan & ajari DICE →</p>`;
    document.body.appendChild(el);

    const kanvas = el.querySelector(".eh-kanvas");
    const hentikan = kurangiGerak ? () => {} : (menang ? konfeti(kanvas) : hujan(kanvas));
    let selesai = false;
    function tutup() {
      if (selesai) return; selesai = true;
      el.classList.add("eh-keluar");
      setTimeout(() => { hentikan(); el.remove(); if (o.onSelesai) o.onSelesai(); }, 600);
    }
    setTimeout(() => el.addEventListener("click", tutup), 700);
    const tombol = (e) => { if (["Enter", " ", "Escape"].includes(e.key)) { e.preventDefault(); tutup(); document.removeEventListener("keydown", tombol); } };
    setTimeout(() => document.addEventListener("keydown", tombol), 700);
    setTimeout(tutup, menang ? 5200 : 5800);
    if (menang && !kurangiGerak) setTimeout(() => { document.body.classList.add("eh-guncang"); setTimeout(() => document.body.classList.remove("eh-guncang"), 450); }, 1750);
  }

  /* ---------------- Konfeti (kemenangan) ---------------- */
  function konfeti(c) {
    const ctx = c.getContext("2d"); let w, h, jalan = true;
    const ukur = () => { w = c.width = innerWidth * devicePixelRatio; h = c.height = innerHeight * devicePixelRatio; };
    ukur(); addEventListener("resize", ukur);
    const warna = ["#c0392b", "#e0a43a", "#f1e8d4", "#4f9d69", "#ffffff", "#f2c230"];
    const P = [];
    const semprot = (x, arah) => { for (let i = 0; i < 90; i++) P.push({ x, y: h * 0.75, vx: arah * (4 + Math.random() * 9) * devicePixelRatio, vy: -(10 + Math.random() * 12) * devicePixelRatio,
      r: (4 + Math.random() * 6) * devicePixelRatio, a: Math.random() * 6, va: (Math.random() - .5) * .3, k: warna[i % warna.length], bentuk: Math.random() < .5 }); };
    setTimeout(() => { semprot(0, 1); semprot(w, -1); }, 1700);
    setTimeout(() => { for (let i = 0; i < 70; i++) P.push({ x: Math.random() * w, y: -20, vx: (Math.random() - .5) * 2, vy: Math.random() * 3 * devicePixelRatio, r: (3 + Math.random() * 5) * devicePixelRatio, a: 0, va: .1, k: warna[i % warna.length], bentuk: true }); }, 2300);
    (function loop() {
      if (!jalan) return;
      ctx.clearRect(0, 0, w, h);
      for (const p of P) {
        p.vy += 0.32 * devicePixelRatio; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.k;
        if (p.bentuk) ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); else { ctx.beginPath(); ctx.arc(0, 0, p.r / 1.6, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      requestAnimationFrame(loop);
    })();
    return () => { jalan = false; removeEventListener("resize", ukur); };
  }

  /* ---------------- Hujan (kegagalan) ---------------- */
  function hujan(c) {
    const ctx = c.getContext("2d"); let w, h, jalan = true;
    const ukur = () => { w = c.width = innerWidth * devicePixelRatio; h = c.height = innerHeight * devicePixelRatio; };
    ukur(); addEventListener("resize", ukur);
    const T = Array.from({ length: 160 }, () => ({ x: Math.random() * w, y: Math.random() * h, l: (10 + Math.random() * 22) * devicePixelRatio, v: (9 + Math.random() * 10) * devicePixelRatio }));
    (function loop() {
      if (!jalan) return;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(170,190,215,.35)"; ctx.lineWidth = 1.2 * devicePixelRatio; ctx.beginPath();
      for (const t of T) {
        t.y += t.v; t.x -= t.v * 0.18;
        if (t.y > h) { t.y = -t.l; t.x = Math.random() * w * 1.2; }
        ctx.moveTo(t.x, t.y); ctx.lineTo(t.x - t.l * 0.18, t.y + t.l);
      }
      ctx.stroke();
      requestAnimationFrame(loop);
    })();
    return () => { jalan = false; removeEventListener("resize", ukur); };
  }

  window.EfekHasil = { tampilkan };
})();
