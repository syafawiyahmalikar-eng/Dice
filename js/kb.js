/* =====================================================================
 * BASIS PENGETAHUAN — Detektif AI: Lacak Barang Bukti
 * ---------------------------------------------------------------------
 * File ini HANYA berisi data (proposisi Atribut(benda) = benar/salah).
 * Tidak ada logika permainan atau logika AI di sini.
 *
 * Format benda: { id, nama, ikon, benar: [daftar id atribut bernilai BENAR] }
 * Atribut yang tidak tercantum di "benar" dianggap bernilai SALAH
 * (closed-world assumption).
 * ===================================================================== */

window.BASIS_PENGETAHUAN = {
  versi: "1.0",

  atribut: [
    // --- Bahan ---
    { id: "logam",            kelompok: "Bahan",   tanya: "Apakah benda itu terbuat (sebagian besar) dari logam?" },
    { id: "plastik",          kelompok: "Bahan",   tanya: "Apakah benda itu punya bagian utama dari plastik?" },
    { id: "kayu",             kelompok: "Bahan",   tanya: "Apakah benda itu punya bagian dari kayu?" },
    { id: "kaca_keramik",     kelompok: "Bahan",   tanya: "Apakah benda itu terbuat dari kaca atau keramik?" },
    { id: "karet_kain",       kelompok: "Bahan",   tanya: "Apakah benda itu terbuat dari karet, kain, atau serat?" },
    // --- Ukuran & berat ---
    { id: "muat_saku",        kelompok: "Ukuran",  tanya: "Apakah benda itu muat di saku celana?" },
    { id: "berat_1kg",        kelompok: "Ukuran",  tanya: "Apakah benda itu lebih berat dari 1 kg?" },
    { id: "panjang_30cm",     kelompok: "Ukuran",  tanya: "Apakah benda itu lebih panjang dari 30 cm (kira-kira satu penggaris)?" },
    // --- Energi ---
    { id: "butuh_listrik",    kelompok: "Energi",  tanya: "Apakah benda itu butuh listrik atau baterai agar berfungsi?" },
    { id: "punya_kabel",      kelompok: "Energi",  tanya: "Apakah benda itu punya kabel?" },
    { id: "bisa_dicharge",    kelompok: "Energi",  tanya: "Apakah benda itu bisa di-charge (diisi ulang dayanya)?" },
    { id: "menghasilkan_panas", kelompok: "Energi", tanya: "Apakah benda itu menghasilkan panas atau api saat dipakai?" },
    // --- Bentuk & bagian ---
    { id: "punya_layar",      kelompok: "Bentuk",  tanya: "Apakah benda itu punya layar atau tampilan angka?" },
    { id: "punya_tombol",     kelompok: "Bentuk",  tanya: "Apakah benda itu punya tombol, saklar, atau kenop?" },
    { id: "bagian_tajam",     kelompok: "Bentuk",  tanya: "Apakah benda itu punya bagian yang tajam atau runcing?" },
    { id: "bagian_bergerak",  kelompok: "Bentuk",  tanya: "Apakah benda itu punya engsel atau bagian yang bisa bergerak?" },
    { id: "punya_pegangan",   kelompok: "Bentuk",  tanya: "Apakah benda itu punya gagang atau pegangan?" },
    { id: "bisa_dilipat",     kelompok: "Bentuk",  tanya: "Apakah benda itu bisa dilipat atau digulung?" },
    { id: "bentuk_silinder",  kelompok: "Bentuk",  tanya: "Apakah bentuk benda itu silinder atau seperti tabung/batang bulat?" },
    // --- Fungsi ---
    { id: "bisa_memotong",    kelompok: "Fungsi",  tanya: "Apakah benda itu dipakai untuk memotong, mengiris, atau memarut?" },
    { id: "untuk_memukul",    kelompok: "Fungsi",  tanya: "Apakah benda itu dipakai dengan cara memukul, menumbuk, atau mencongkel?" },
    { id: "menyatukan_benda", kelompok: "Fungsi",  tanya: "Apakah benda itu dipakai untuk menyatukan, mengikat, atau menempelkan sesuatu?" },
    { id: "menyimpan_data",   kelompok: "Fungsi",  tanya: "Apakah benda itu bisa menyimpan data digital?" },
    { id: "menampung_cairan_makanan", kelompok: "Fungsi", tanya: "Apakah benda itu menampung cairan atau makanan?" },
    { id: "mengeluarkan_suara", kelompok: "Fungsi", tanya: "Apakah benda itu mengeluarkan suara saat dipakai (bunyi, bising, peluit)?" },
    { id: "habis_pakai",      kelompok: "Fungsi",  tanya: "Apakah benda itu habis atau perlu diganti setelah dipakai?" },
    // --- Penggunaan ---
    { id: "dua_tangan",       kelompok: "Penggunaan", tanya: "Apakah benda itu umumnya dipakai dengan dua tangan?" },
    // --- Lokasi umum ---
    { id: "umum_di_dapur",    kelompok: "Lokasi",  tanya: "Apakah benda itu umumnya ada di dapur?" },
    { id: "umum_di_kantor",   kelompok: "Lokasi",  tanya: "Apakah benda itu umumnya ada di kantor?" },
    { id: "umum_di_gudang",   kelompok: "Lokasi",  tanya: "Apakah benda itu umumnya ada di gudang atau bengkel?" }
  ],

  kasus: [
    {
      id: "gudang",
      nama: "Pembobolan Gudang",
      nomor: "001",
      ringkasan: "Pukul 02.00 dini hari, gembok gudang logistik ditemukan rusak dan sebuah barang tertinggal di TKP. Kamu satu-satunya saksi yang melihatnya.",
      benda: [
        { id: "obeng",          nama: "Obeng",          ikon: "🪛", benar: ["logam","plastik","muat_saku","punya_pegangan","bentuk_silinder","umum_di_gudang"] },
        { id: "linggis",        nama: "Linggis",        ikon: "🦯", benar: ["logam","berat_1kg","panjang_30cm","untuk_memukul","dua_tangan","umum_di_gudang"] },
        { id: "palu",           nama: "Palu",           ikon: "🔨", benar: ["logam","kayu","punya_pegangan","untuk_memukul","umum_di_gudang"] },
        { id: "gunting_kawat",  nama: "Gunting Kawat",  ikon: "✂️", benar: ["logam","plastik","berat_1kg","panjang_30cm","bagian_tajam","bagian_bergerak","punya_pegangan","bisa_memotong","dua_tangan","umum_di_gudang"] },
        { id: "tang",           nama: "Tang",           ikon: "🗜️", benar: ["logam","plastik","muat_saku","bagian_bergerak","punya_pegangan","bisa_memotong","umum_di_gudang"] },
        { id: "kunci_inggris",  nama: "Kunci Inggris",  ikon: "🔧", benar: ["logam","bagian_bergerak","punya_pegangan","umum_di_gudang"] },
        { id: "gergaji",        nama: "Gergaji",        ikon: "🪚", benar: ["logam","plastik","panjang_30cm","bagian_tajam","punya_pegangan","bisa_memotong","umum_di_gudang"] },
        { id: "senter",         nama: "Senter",         ikon: "🔦", benar: ["plastik","muat_saku","butuh_listrik","punya_tombol","bentuk_silinder","umum_di_gudang"] },
        { id: "bor_listrik",    nama: "Bor Listrik",    ikon: "🛠️", benar: ["logam","plastik","berat_1kg","butuh_listrik","punya_kabel","punya_tombol","bagian_tajam","bagian_bergerak","punya_pegangan","mengeluarkan_suara","umum_di_gudang"] },
        { id: "meteran",        nama: "Meteran",        ikon: "📏", benar: ["logam","plastik","muat_saku","punya_tombol","bagian_bergerak","bisa_dilipat","umum_di_gudang"] },
        { id: "cutter",         nama: "Cutter",         ikon: "🔪", benar: ["logam","plastik","muat_saku","bagian_tajam","bagian_bergerak","bisa_memotong","umum_di_gudang","umum_di_kantor"] },
        { id: "gembok",         nama: "Gembok",         ikon: "🔒", benar: ["logam","muat_saku","bagian_bergerak","umum_di_gudang"] },
        { id: "rantai",         nama: "Rantai",         ikon: "⛓️", benar: ["logam","berat_1kg","panjang_30cm","bagian_bergerak","bisa_dilipat","umum_di_gudang"] },
        { id: "tali_tambang",   nama: "Tali Tambang",   ikon: "🪢", benar: ["karet_kain","panjang_30cm","bisa_dilipat","menyatukan_benda","umum_di_gudang"] },
        { id: "lakban",         nama: "Lakban",         ikon: "🧻", benar: ["plastik","bentuk_silinder","menyatukan_benda","habis_pakai","umum_di_gudang"] },
        { id: "paku",           nama: "Paku",           ikon: "📍", benar: ["logam","muat_saku","bagian_tajam","bentuk_silinder","menyatukan_benda","habis_pakai","umum_di_gudang"] },
        { id: "kotak_perkakas", nama: "Kotak Perkakas", ikon: "🧰", benar: ["logam","plastik","berat_1kg","panjang_30cm","bagian_bergerak","punya_pegangan","umum_di_gudang"] },
        { id: "kunci_l",        nama: "Kunci L",        ikon: "🔑", benar: ["logam","muat_saku","umum_di_gudang"] },
        { id: "gerinda",        nama: "Gerinda",        ikon: "⚙️", benar: ["logam","plastik","berat_1kg","butuh_listrik","punya_kabel","punya_tombol","menghasilkan_panas","bagian_tajam","bagian_bergerak","punya_pegangan","bisa_memotong","mengeluarkan_suara","dua_tangan","umum_di_gudang"] },
        { id: "solder",         nama: "Solder",         ikon: "🖊️", benar: ["logam","plastik","butuh_listrik","punya_kabel","menghasilkan_panas","punya_pegangan","bentuk_silinder","menyatukan_benda","umum_di_gudang"] },
        { id: "tangga_lipat",   nama: "Tangga Lipat",   ikon: "🪜", benar: ["logam","berat_1kg","panjang_30cm","bagian_bergerak","bisa_dilipat","dua_tangan","umum_di_gudang"] },
        { id: "ember",          nama: "Ember",          ikon: "🪣", benar: ["plastik","punya_pegangan","bentuk_silinder","menampung_cairan_makanan","umum_di_gudang"] },
        { id: "sarung_tangan",  nama: "Sarung Tangan",  ikon: "🧤", benar: ["karet_kain","muat_saku","bisa_dilipat","dua_tangan","umum_di_gudang"] },
        { id: "kawat",          nama: "Gulungan Kawat", ikon: "➰", benar: ["logam","panjang_30cm","bisa_dilipat","menyatukan_benda","habis_pakai","umum_di_gudang"] },
        { id: "multimeter",     nama: "Multimeter",     ikon: "📟", benar: ["plastik","butuh_listrik","punya_kabel","punya_layar","punya_tombol","mengeluarkan_suara","umum_di_gudang"] },
        { id: "kapak",          nama: "Kapak",          ikon: "🪓", benar: ["logam","kayu","berat_1kg","panjang_30cm","bagian_tajam","punya_pegangan","bisa_memotong","untuk_memukul","dua_tangan","umum_di_gudang"] },
        { id: "pahat",          nama: "Pahat",          ikon: "🗡️", benar: ["logam","kayu","bagian_tajam","punya_pegangan","bisa_memotong","umum_di_gudang"] },
        { id: "amplas",         nama: "Amplas",         ikon: "📄", benar: ["muat_saku","bisa_dilipat","habis_pakai","umum_di_gudang"] },
        { id: "lampu_darurat",  nama: "Lampu Darurat",  ikon: "💡", benar: ["plastik","butuh_listrik","bisa_dicharge","punya_tombol","punya_pegangan","umum_di_gudang"] },
        { id: "palu_godam",     nama: "Palu Godam",     ikon: "🔨", benar: ["logam","kayu","berat_1kg","panjang_30cm","punya_pegangan","untuk_memukul","dua_tangan","umum_di_gudang"] }
      ]
    },
    {
      id: "dapur",
      nama: "Kekacauan Dapur Restoran",
      nomor: "002",
      ringkasan: "Dapur Restoran Seroja porak-poranda menjelang jam makan malam. Koki kepala yakin ada satu benda yang menjadi kunci kekacauan ini, dan kamu melihatnya.",
      benda: [
        { id: "spatula",        nama: "Spatula Kayu",   ikon: "🥄", benar: ["kayu","punya_pegangan","umum_di_dapur"] },
        { id: "ulekan",         nama: "Ulekan",         ikon: "🪨", benar: ["berat_1kg","untuk_memukul","umum_di_dapur"] },
        { id: "blender",        nama: "Blender",        ikon: "🥤", benar: ["logam","plastik","berat_1kg","butuh_listrik","punya_kabel","punya_tombol","bagian_tajam","bagian_bergerak","bisa_memotong","menampung_cairan_makanan","mengeluarkan_suara","umum_di_dapur"] },
        { id: "panci_presto",   nama: "Panci Presto",   ikon: "🍲", benar: ["logam","berat_1kg","punya_pegangan","bentuk_silinder","menampung_cairan_makanan","mengeluarkan_suara","umum_di_dapur"] },
        { id: "parutan",        nama: "Parutan",        ikon: "🧀", benar: ["logam","bagian_tajam","punya_pegangan","bisa_memotong","umum_di_dapur"] },
        { id: "pisau_dapur",    nama: "Pisau Dapur",    ikon: "🔪", benar: ["logam","plastik","bagian_tajam","punya_pegangan","bisa_memotong","umum_di_dapur"] },
        { id: "talenan",        nama: "Talenan",        ikon: "🪵", benar: ["kayu","panjang_30cm","umum_di_dapur"] },
        { id: "sendok_sayur",   nama: "Sendok Sayur",   ikon: "🥄", benar: ["logam","panjang_30cm","punya_pegangan","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "wajan",          nama: "Wajan",          ikon: "🍳", benar: ["logam","berat_1kg","panjang_30cm","punya_pegangan","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "rice_cooker",    nama: "Rice Cooker",    ikon: "🍚", benar: ["logam","plastik","berat_1kg","butuh_listrik","punya_kabel","punya_tombol","menghasilkan_panas","punya_pegangan","bentuk_silinder","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "mixer",          nama: "Mixer",          ikon: "🎛️", benar: ["logam","plastik","butuh_listrik","punya_kabel","punya_tombol","bagian_bergerak","punya_pegangan","mengeluarkan_suara","umum_di_dapur"] },
        { id: "termos",         nama: "Termos",         ikon: "🫙", benar: ["logam","plastik","bentuk_silinder","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "saringan",       nama: "Saringan",       ikon: "🥣", benar: ["logam","punya_pegangan","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "gunting_dapur",  nama: "Gunting Dapur",  ikon: "✂️", benar: ["logam","plastik","bagian_tajam","bagian_bergerak","punya_pegangan","bisa_memotong","umum_di_dapur"] },
        { id: "pembuka_botol",  nama: "Pembuka Botol",  ikon: "🍾", benar: ["logam","muat_saku","umum_di_dapur"] },
        { id: "teko",           nama: "Teko",           ikon: "🫖", benar: ["kaca_keramik","punya_pegangan","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "gelas_kaca",     nama: "Gelas Kaca",     ikon: "🥛", benar: ["kaca_keramik","bentuk_silinder","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "piring_keramik", nama: "Piring Keramik", ikon: "🍽️", benar: ["kaca_keramik","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "sumpit",         nama: "Sumpit",         ikon: "🥢", benar: ["kayu","bentuk_silinder","umum_di_dapur"] },
        { id: "pengocok_telur", nama: "Pengocok Telur", ikon: "🥚", benar: ["logam","punya_pegangan","umum_di_dapur"] },
        { id: "korek_api_gas",  nama: "Korek Api Gas",  ikon: "🔥", benar: ["plastik","muat_saku","punya_tombol","menghasilkan_panas","habis_pakai","umum_di_dapur"] },
        { id: "kompor_portabel",nama: "Kompor Portabel",ikon: "♨️", benar: ["logam","berat_1kg","punya_tombol","menghasilkan_panas","umum_di_dapur"] },
        { id: "timbangan_dapur",nama: "Timbangan Dapur",ikon: "⚖️", benar: ["plastik","butuh_listrik","punya_layar","punya_tombol","umum_di_dapur"] },
        { id: "toaster",        nama: "Toaster",        ikon: "🍞", benar: ["logam","plastik","berat_1kg","butuh_listrik","punya_kabel","punya_tombol","menghasilkan_panas","bagian_bergerak","umum_di_dapur"] },
        { id: "microwave",      nama: "Microwave",      ikon: "📦", benar: ["logam","berat_1kg","panjang_30cm","butuh_listrik","punya_kabel","punya_layar","punya_tombol","menghasilkan_panas","bagian_bergerak","mengeluarkan_suara","umum_di_dapur"] },
        { id: "kulkas",         nama: "Kulkas",         ikon: "🧊", benar: ["logam","plastik","berat_1kg","panjang_30cm","butuh_listrik","punya_kabel","bagian_bergerak","menampung_cairan_makanan","umum_di_dapur"] },
        { id: "celemek",        nama: "Celemek",        ikon: "🦺", benar: ["karet_kain","panjang_30cm","bisa_dilipat","umum_di_dapur"] },
        { id: "serbet",         nama: "Serbet",         ikon: "🧽", benar: ["karet_kain","muat_saku","bisa_dilipat","umum_di_dapur"] },
        { id: "tusuk_sate",     nama: "Tusuk Sate",     ikon: "🍢", benar: ["kayu","bagian_tajam","bentuk_silinder","habis_pakai","umum_di_dapur"] },
        { id: "tabung_gas",     nama: "Tabung Gas",     ikon: "🛢️", benar: ["logam","berat_1kg","panjang_30cm","punya_pegangan","bentuk_silinder","menampung_cairan_makanan","umum_di_dapur"] }
      ]
    },
    {
      id: "kantor",
      nama: "Misteri Ruang Kantor",
      nomor: "003",
      ringkasan: "Dokumen rahasia lenyap dari ruang direksi PT Cahaya Lestari. CCTV mati, tetapi kamu sempat melihat satu benda yang ditinggalkan di meja.",
      benda: [
        { id: "stapler",        nama: "Stapler",        ikon: "📎", benar: ["logam","plastik","bagian_bergerak","menyatukan_benda","umum_di_kantor"] },
        { id: "flashdisk",      nama: "Flashdisk",      ikon: "💾", benar: ["logam","plastik","muat_saku","menyimpan_data","umum_di_kantor"] },
        { id: "gunting_kertas", nama: "Gunting Kertas", ikon: "✂️", benar: ["logam","plastik","bagian_tajam","bagian_bergerak","punya_pegangan","bisa_memotong","umum_di_kantor"] },
        { id: "power_bank",     nama: "Power Bank",     ikon: "🔋", benar: ["plastik","muat_saku","bisa_dicharge","punya_tombol","umum_di_kantor"] },
        { id: "pembolong_kertas",nama:"Pembolong Kertas",ikon:"🕳️", benar: ["logam","bagian_tajam","bagian_bergerak","umum_di_kantor"] },
        { id: "laptop",         nama: "Laptop",         ikon: "💻", benar: ["logam","plastik","berat_1kg","panjang_30cm","butuh_listrik","bisa_dicharge","punya_layar","punya_tombol","bagian_bergerak","bisa_dilipat","menyimpan_data","mengeluarkan_suara","umum_di_kantor"] },
        { id: "mouse",          nama: "Mouse",          ikon: "🖱️", benar: ["plastik","muat_saku","butuh_listrik","punya_kabel","punya_tombol","umum_di_kantor"] },
        { id: "keyboard",       nama: "Keyboard",       ikon: "⌨️", benar: ["plastik","panjang_30cm","butuh_listrik","punya_kabel","punya_tombol","umum_di_kantor"] },
        { id: "printer",        nama: "Printer",        ikon: "🖨️", benar: ["plastik","berat_1kg","panjang_30cm","butuh_listrik","punya_kabel","punya_tombol","bagian_bergerak","mengeluarkan_suara","umum_di_kantor"] },
        { id: "kalkulator",     nama: "Kalkulator",     ikon: "🧮", benar: ["plastik","muat_saku","butuh_listrik","punya_layar","punya_tombol","umum_di_kantor"] },
        { id: "pulpen",         nama: "Pulpen",         ikon: "🖊️", benar: ["plastik","muat_saku","bentuk_silinder","habis_pakai","umum_di_kantor"] },
        { id: "pensil",         nama: "Pensil",         ikon: "✏️", benar: ["kayu","muat_saku","bentuk_silinder","habis_pakai","umum_di_kantor"] },
        { id: "penghapus",      nama: "Penghapus",      ikon: "🩹", benar: ["karet_kain","muat_saku","habis_pakai","umum_di_kantor"] },
        { id: "penggaris",      nama: "Penggaris",      ikon: "📐", benar: ["plastik","panjang_30cm","umum_di_kantor"] },
        { id: "map_plastik",    nama: "Map Plastik",    ikon: "📁", benar: ["plastik","panjang_30cm","bisa_dilipat","umum_di_kantor"] },
        { id: "amplop",         nama: "Amplop",         ikon: "✉️", benar: ["bisa_dilipat","habis_pakai","umum_di_kantor"] },
        { id: "lem_kertas",     nama: "Lem Kertas",     ikon: "🧴", benar: ["plastik","muat_saku","bentuk_silinder","menyatukan_benda","menampung_cairan_makanan","habis_pakai","umum_di_kantor"] },
        { id: "klip_kertas",    nama: "Klip Kertas",    ikon: "📎", benar: ["logam","muat_saku","menyatukan_benda","umum_di_kantor"] },
        { id: "selotip",        nama: "Selotip",        ikon: "🎞️", benar: ["plastik","muat_saku","bentuk_silinder","menyatukan_benda","habis_pakai","umum_di_kantor"] },
        { id: "stempel",        nama: "Stempel",        ikon: "🔖", benar: ["plastik","muat_saku","punya_pegangan","umum_di_kantor"] },
        { id: "hardisk_eksternal",nama:"Hardisk Eksternal",ikon:"🗄️", benar: ["logam","plastik","muat_saku","butuh_listrik","punya_kabel","menyimpan_data","umum_di_kantor"] },
        { id: "charger_hp",     nama: "Charger HP",     ikon: "🔌", benar: ["plastik","muat_saku","butuh_listrik","punya_kabel","umum_di_kantor"] },
        { id: "headset",        nama: "Headset",        ikon: "🎧", benar: ["plastik","karet_kain","butuh_listrik","punya_kabel","mengeluarkan_suara","umum_di_kantor"] },
        { id: "proyektor",      nama: "Proyektor",      ikon: "📽️", benar: ["plastik","berat_1kg","butuh_listrik","punya_kabel","punya_tombol","menghasilkan_panas","mengeluarkan_suara","umum_di_kantor"] },
        { id: "spidol",         nama: "Spidol",         ikon: "🖍️", benar: ["plastik","muat_saku","bentuk_silinder","menampung_cairan_makanan","habis_pakai","umum_di_kantor"] },
        { id: "kursi_kantor",   nama: "Kursi Kantor",   ikon: "🪑", benar: ["logam","plastik","karet_kain","berat_1kg","panjang_30cm","bagian_bergerak","umum_di_kantor"] },
        { id: "buku_catatan",   nama: "Buku Catatan",   ikon: "📓", benar: ["habis_pakai","umum_di_kantor"] },
        { id: "terminal_listrik",nama:"Terminal Listrik",ikon:"🔌", benar: ["plastik","panjang_30cm","butuh_listrik","punya_kabel","punya_tombol","umum_di_kantor","umum_di_gudang"] },
        { id: "webcam",         nama: "Webcam",         ikon: "📷", benar: ["plastik","muat_saku","butuh_listrik","punya_kabel","bagian_bergerak","umum_di_kantor"] },
        { id: "bantalan_tinta", nama: "Bantalan Tinta Stempel", ikon: "🟦", benar: ["plastik","muat_saku","bagian_bergerak","menampung_cairan_makanan","habis_pakai","umum_di_kantor"] }
      ]
    }
  ]
};
