# Detektif AI: Lacak Barang Bukti

Tugas Besar Aplikasi Kecerdasan Buatan, Jalur B3 (permainan tebak-tebakan seperti Akinator).

## Struktur file

```
detektif-ai/
├── index.html      → tampilan (semua layar)
├── css/style.css   → gaya visual
└── js/
    ├── kb.js       → BASIS PENGETAHUAN: 30 atribut, 3 kasus × 30 benda (data saja)
    ├── ai.js       → MODUL AI: pemilih pertanyaan, pembaru skor (certainty factor),
    │                 pengambil keputusan, pencatat penjelasan, modul belajar
    └── game.js     → MESIN PERMAINAN: alur layar, skor, statistik, simulasi, admin
```

Mesin permainan hanya memanggil fungsi publik Modul AI. Pilihan rahasia pemain tidak pernah dikirim ke Modul AI.

## Menjalankan

Buka `index.html` langsung di browser. Tidak perlu server, instalasi, atau login.

## Deploy gratis (GitHub Pages)

1. Buat repository baru di GitHub, lalu unggah seluruh isi folder ini (index.html harus berada di akar repository).
2. Buka Settings → Pages → Source: *Deploy from a branch* → Branch: `main` / folder `/ (root)` → Save.
3. Tunggu 1–2 menit. Game bisa dibuka di `https://<username>.github.io/<nama-repo>/`.

Alternatif: seret folder ini ke https://app.netlify.com/drop.

## Hal yang perlu diketahui

- **PIN admin** bawaan adalah `1234`. Ubah di `js/game.js` (KONFIG.pinAdmin) sebelum demo.
- **Pembelajaran, statistik, dan pengaturan** disimpan di localStorage browser masing-masing pemain. Karena GitHub Pages bersifat statis, benda baru yang diajarkan di satu perangkat tidak otomatis muncul di perangkat lain. Gunakan menu Admin → *Ekspor basis pengetahuan (JSON)* untuk memindahkan hasil pembelajaran ke `kb.js`.
- **Aturan AI** (ambang 85%, selisih 15 poin, batas pertanyaan, dll.) ada di objek `ATURAN` di bagian atas `js/ai.js`.
- **Bukti AI berguna:** menu Statistik → Simulasi otomatis membandingkan AI heuristik dengan pertanyaan acak. Hasilnya bisa diunduh sebagai CSV untuk laporan.
