# DICE: Detective Investigation & Clue Exploration

Game tebak barang bukti ala Akinator: pemain menjadi saksi, dan detektif DICE menebak barang bukti lewat pertanyaan ya/tidak, bernalar dengan teorema Bayes, dan makin pintar dari setiap permainan.

Tugas Besar Aplikasi Kecerdasan Buatan, Jalur B3 (permainan tebak-tebakan seperti Akinator).

## Struktur file

```
dice/
├── index.html              → tampilan (semua layar, termasuk layar proyektor Mode Kelas)
├── ikut.html               → halaman HP mahasiswa untuk Mode Kelas
├── css/style.css           → gaya visual
├── database.rules.json     → aturan keamanan Firebase (dipasang setelah test mode habis)
└── js/
    ├── kb.js               → BASIS PENGETAHUAN: 36 atribut, 6 kasus × 30 benda = 180 benda (data saja)
    ├── ikon.js             → ikon SVG setiap benda (tertanam, tidak butuh internet)
    ├── cerita.js           → cerita intro setiap kasus (data narasi)
    ├── ai.js               → MODUL AI: pemilih pertanyaan, pembaru skor (certainty factor),
    │                         pengambil keputusan, pencatat penjelasan, modul belajar
    ├── firebase-config.js  → konfigurasi database
    ├── masukan.js          → formulir masukan pemain setelah permainan
    ├── suara.js            → efek suara (dibuat oleh browser, tanpa file audio)
    ├── db.js               → LAPISAN PENYIMPANAN: akses database (Firebase / uji lokal / offline)
    ├── game.js             → MESIN PERMAINAN: alur layar, skor, statistik, simulasi, admin
    ├── kelas.js            → MODE KELAS (moderator): ruang, voting → certainty factor, papan skor
    └── ikut.js             → MODE KELAS (mahasiswa): gabung ruang & kirim suara
```

## Mode Kelas

1. Moderator membuka game di laptop yang tersambung ke proyektor, lalu klik **Mode Kelas** → pilih kasus, kesulitan, dan barang bukti (atau acak) → **Buat Ruang**.
2. Mahasiswa membuka `https://syafawiyahmalikar-eng.github.io/dice/ikut.html` (atau scan QR), memasukkan kode ruang dan nama. Tanpa login.
3. Barang bukti rahasia hanya tampil di HP mahasiswa. Modul AI di laptop moderator tidak pernah membacanya.
4. Setiap pertanyaan AI dijawab lewat voting. Rata-rata suara (Ya +1 … Tidak −1) menjadi **certainty factor kelas** yang dikirim ke AI. Voting dianggap tegas bila |CF| ≥ 0,8.
5. Mahasiswa mendapat poin **Saksi Terpercaya** untuk setiap suara yang searah dengan fakta barang bukti.
6. Setiap ronde tercatat di menu Statistik (sumber: database bersama) sebagai data uji pengguna.

Uji coba tanpa internet di satu komputer: buka `index.html?db=lokal` dan `ikut.html?db=lokal` di beberapa tab browser yang sama.

## Database (Firebase Realtime Database)

- Konfigurasi ada di `js/firebase-config.js`. Pastikan `databaseURL` sama dengan alamat di Firebase Console → Realtime Database → tab Data.
- Data yang disimpan: `ruang/` (Mode Kelas), `statistik/` (semua ronde dari semua perangkat), `pembelajaran/` (benda baru & koreksi, dibagi ke semua pemain).
- Jika database tidak terhubung, game otomatis memakai mode offline (localStorage) seperti versi sebelumnya; hanya Mode Kelas yang tidak tersedia.
- **Test mode Firebase berakhir 30 hari setelah dibuat.** Sebelum itu, salin isi `database.rules.json` ke Firebase Console → Realtime Database → tab Rules → Publish.

Mesin permainan hanya memanggil fungsi publik Modul AI. Pilihan rahasia pemain tidak pernah dikirim ke Modul AI.

## Alamat

- Game: https://syafawiyahmalikar-eng.github.io/dice/
- Halaman HP mahasiswa (Mode Kelas): https://syafawiyahmalikar-eng.github.io/dice/ikut.html

## Menjalankan

Buka `index.html` langsung di browser. Tidak perlu server, instalasi, atau login.

## Deploy gratis (GitHub Pages)

1. Buat repository baru di GitHub, lalu unggah seluruh isi folder ini (index.html harus berada di akar repository).
2. Buka Settings → Pages → Source: *Deploy from a branch* → Branch: `main` / folder `/ (root)` → Save.
3. Tunggu 1–2 menit. Game bisa dibuka di `https://<username>.github.io/<nama-repo>/`.

Alternatif: seret folder ini ke https://app.netlify.com/drop.

## Hal yang perlu diketahui

- **PIN admin** diatur di `js/game.js` (KONFIG.pinAdmin).
- **Pembelajaran dan statistik** disimpan di database bersama bila terhubung (dan selalu juga di localStorage sebagai cadangan). Menu Admin → *Ekspor basis pengetahuan (JSON)* dapat dipakai untuk memindahkan hasil pembelajaran ke `kb.js` secara permanen.
- **Aturan AI** (ambang 85%, selisih 15 poin, batas pertanyaan, dll.) ada di objek `ATURAN` di bagian atas `js/ai.js`.
- **Bukti AI berguna:** menu Statistik → Simulasi otomatis membandingkan AI heuristik dengan pertanyaan acak. Hasilnya bisa diunduh sebagai CSV untuk laporan.

## Kasus

| No | Kasus | Isi |
|---|---|---|
| 001 | Pembobolan Gudang | perkakas & alat bengkel |
| 002 | Kekacauan Dapur Restoran | peralatan dapur |
| 003 | Misteri Ruang Kantor | alat kantor & elektronik |
| 004 | Banjir di Kamar Mandi Kos | perlengkapan kamar mandi |
| 005 | Sabotase Laboratorium Kampus | alat laboratorium |
| 006 | Sabotase Malam Final di GOR | perlengkapan olahraga |

Setiap kasus dibuka dengan cerita 4 adegan (bisa dilewati). Di Mode Kelas, moderator dapat menekan **Bacakan cerita kasus** di lobi. Semua tokoh dan tempat dalam cerita adalah fiktif.

## Kredit ikon

- Ikon `gi:*`: [game-icons.net](https://game-icons.net) oleh Lorc, Delapouite, dan kontributor, lisensi CC BY 3.0.
- Ikon `mdi:*`: [Material Design Icons](https://pictogrammers.com/library/mdi/) oleh Pictogrammers, lisensi Apache 2.0.
- Ikon `x:*`: digambar khusus untuk game ini.
- Musik latar: "Game Music" oleh vaitsez (berkas dari pengguna; sesuaikan kredit dengan sumber unduhannya, misalnya Pixabay).

## AI yang belajar

- **Pemilihan pertanyaan berbasis information gain**: AI memilih pertanyaan yang paling banyak mengurangi ketidakpastian (entropi, dalam bit), ditimbang dengan peluang posterior tiap kandidat.
- **Peluang Bayes**: setiap jawaban memperbarui peluang tiap kandidat, dengan memperhitungkan kemungkinan saksi keliru (5%). AI menuduh saat peluang kandidat teratas ≥ 90%.
- **Belajar otomatis**: setelah setiap ronde (mode biasa maupun Mode Kelas), jawaban saksi dicatat sebagai pengalaman untuk pasangan (benda, atribut). Keyakinan AI: `P(ya) = (0,95 × 4 + jumlah ya) / (4 + jumlah ya + jumlah tidak)` (data pakar sebagai prior, pengalaman sebagai bukti). Pengalaman disimpan di Firebase (`pengalaman/`) dan dibagi ke semua perangkat.
- **Pertanyaan yang sering dijawab ragu** nilainya dikurangi saat AI memilih pertanyaan.
- Menu **Statistik → Uji kemampuan belajar AI** menunjukkan akurasi sebelum dan sesudah belajar. Menu **Admin** menampilkan apa yang sudah dipelajari AI dan tombol untuk melupakannya.
- Semua parameter ada di objek `ATURAN` di bagian atas `js/ai.js`.

## Masukan pemain

Setelah permainan selesai (main sendiri maupun di HP mahasiswa pada Mode Kelas), pemain bisa memberi bintang 1–5 untuk keseruan, kemudahan memahami penjelasan DICE, dan seberapa pintar DICE terasa, memilih label cepat, serta menulis komentar. Data tersimpan di Firebase (`masukan/`); bila offline, disimpan di perangkat dan dikirim otomatis saat database tersambung. Ringkasan, daftar komentar, dan unduhan CSV ada di menu **Admin → Masukan pemain**, cocok sebagai data kuesioner uji pengguna.

## Efek suara

Suara dibuat langsung oleh browser (Web Audio API), tanpa file audio: ketukan mesin tik saat menjawab, genderang saat DICE menuduh, nada cerah saat tebakan **benar**, dengung saat tebakan **salah**, fanfare saat kasus terpecahkan, dan nada "wah-wah" saat gagal. Tombol 🔊/🔇 di pojok kanan atas untuk menyalakan/mematikan (tersimpan per perangkat).

**Musik latar** (`assets/musik-latar.mp3`) diputar berulang di halaman utama dan layar proyektor (tidak di HP mahasiswa), mulai setelah klik pertama, otomatis dipelankan saat DICE menuduh atau mengumumkan hasil, dan berhenti saat tab ditinggalkan. Tombol 🎵 untuk menyalakan/mematikan. Volume diatur di `js/suara.js` (VOL_MUSIK). Di Mode Kelas, suara keluar dari laptop moderator dan HP mahasiswa.

## Layar sambutan

Saat web dibuka, muncul layar **WELCOME TO DICE** beranimasi (sekali per sesi browser). Tombol **Masuk ke Markas Detektif** sekaligus menyalakan musik latar dan efek suara. Tambahkan `?sambutan=1` di alamat untuk menampilkannya lagi (misalnya saat demo).

## Transisi

Setiap pindah layar, tirai bergaya berkas detektif menyapu layar dengan logo DICE dan nama tujuan (mis. "RUANG INTEROGASI"), disertai suara "wuss". Tombol berbunyi klik lembut, dan tombol di layar sambutan memunculkan efek lensa kamera menutup dengan suara "masuk markas". Animasi otomatis dimatikan untuk perangkat yang mengaktifkan pengaturan *kurangi gerakan*.

## Animasi hasil kasus

- **Terpecahkan:** lampu sorot menyala, kartu barang bukti berputar masuk, borgol jatuh, judul **KASUS TERPECAHKAN**, stempel hijau **CASE CLOSED**, layar bergetar, dan konfeti dari kedua sisi.
- **Belum terpecahkan:** layar meredup dengan hujan, kilat alarm merah, judul *glitch*, berkas bertanda tanya robek untuk mengungkap **barang bukti sebenarnya**, dan stempel biru **COLD CASE**.

Animasi tampil di mode biasa dan layar proyektor Mode Kelas; klik atau tekan Enter untuk lanjut ke laporan (otomatis tertutup setelah ±5 detik).
