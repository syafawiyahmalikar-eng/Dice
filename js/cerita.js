/* =====================================================================
 * CERITA INTRO KASUS — DICE
 * ---------------------------------------------------------------------
 * Data narasi saja (tanpa logika). Setiap kasus punya beberapa adegan:
 *   { judul, teks, ikon: [kunci ikon untuk ilustrasi] }
 * Semua tokoh, tempat, dan perusahaan dalam cerita adalah fiktif.
 * ===================================================================== */
window.CERITA = {
  warna: {
    gudang: "#c0392b", dapur: "#d9822b", kantor: "#3b6ea5",
    kamar_mandi: "#2a9d8f", lab: "#7b5ea7", olahraga: "#4f9d69", arsip: "#8a7a5c"
  },

  gudang: [
    { judul: "Pukul 02.13", ikon: ["gi:warehouse", "gi:flashlight"],
      teks: "Malam itu sunyi di Gudang Logistik Sinar Jaya. Pak Darto, satpam shift malam, mendengar bunyi logam beradu dari arah gudang nomor 7. Saat senternya diarahkan ke pintu samping, gembok sudah patah dan pintu terbuka sedikit." },
    { judul: "Rak yang Porak-Poranda", ikon: ["gi:toolbox", "gi:crime-scene-tape"],
      teks: "Rak perkakas berantakan. Tidak ada barang besar yang hilang, tetapi pelaku kabur terburu-buru dan meninggalkan satu benda di lantai, tepat di samping peti suku cadang mahal." },
    { judul: "Saksi Satu-satunya", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu pekerja shift malam yang sempat melihat benda itu sebelum lampu gudang padam. Benda itu kini disegel di kantong barang bukti, dan hanya kamu yang tahu bentuknya." },
    { judul: "Detektif DICE Tiba", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Detektif DICE tidak bisa membuka kantong bukti. Ia hanya bisa bertanya, dan setiap jawabanmu akan menyingkirkan kemungkinan yang salah. Jawablah dengan jujur dan biarkan ia menyimpulkan." }
  ],

  dapur: [
    { judul: "Menjelang Jam Makan Malam", ikon: ["gi:chef-toque", "gi:cooking-pot"],
      teks: "Pukul 17.45, Restoran Seroja bersiap melayani 120 tamu rombongan pernikahan. Semua kompor menyala dan pelayan berlarian. Tiba-tiba terdengar suara benda jatuh dari dapur belakang." },
    { judul: "Dapur Porak-Poranda", ikon: ["gi:fire", "gi:crime-scene-tape"],
      teks: "Panci terbalik, sambal tumpah ke lantai, dan bau gas memenuhi ruangan. Bu Ratna, koki kepala, yakin ini bukan kecelakaan: seseorang memakai satu benda untuk mengacaukan dapur." },
    { judul: "Kamu Melihatnya", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu pelayan yang kebetulan masuk dapur tepat setelah kejadian. Benda itu tergeletak di dekat meja saji, dan kamu sempat memperhatikannya baik-baik." },
    { judul: "Detektif DICE Tiba", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Manajer restoran memanggil Detektif DICE. Ia akan menginterogasimu dengan pertanyaan ya atau tidak. Semakin jujur jawabanmu, semakin cepat kasus ini selesai sebelum tamu datang." }
  ],

  kantor: [
    { judul: "Senin Pagi, Lantai 9", ikon: ["mdi:office-building", "gi:open-folder"],
      teks: "Map berisi dokumen tender rahasia PT Cahaya Lestari lenyap dari ruang direksi. CCTV lantai 9 ternyata mati sejak pukul 21.00 pada Jumat malam." },
    { judul: "Jejak di Meja Direktur", ikon: ["gi:office-chair", "gi:crime-scene-tape"],
      teks: "Laci meja direktur terbuka paksa. Di atas meja tertinggal satu benda yang bukan milik direktur, dan semua orang di kantor bersumpah tidak pernah meletakkannya di sana." },
    { judul: "Staf yang Lembur", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu staf yang lembur Jumat malam itu. Saat lewat di depan ruang direksi, kamu sempat melihat benda itu di atas meja, sebelum lampu koridor dimatikan." },
    { judul: "Detektif DICE Tiba", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Detektif DICE dipanggil untuk menyelidiki. Ia tidak bisa melihat benda itu, tetapi ia bisa menalar dari jawabanmu. Satu benda, banyak kemungkinan, dan hanya kamu saksinya." }
  ],

  kamar_mandi: [
    { judul: "Tengah Malam di Kos Melati", ikon: ["gi:shower", "mdi:faucet"],
      teks: "Air merembes dari langit-langit kamar di lantai satu Kos Melati. Penghuninya terbangun karena kasurnya basah. Sumbernya dari kamar mandi bersama di lantai dua." },
    { judul: "Saluran yang Tersumbat", ikon: ["gi:plunger", "gi:crime-scene-tape"],
      teks: "Bu Siti, ibu kos, menemukan keran dibiarkan terbuka dan saluran pembuangan tersumbat. Penyebabnya satu benda yang terjepit di lubang saluran. Siapa yang meninggalkannya di sana?" },
    { judul: "Penghuni Kamar 7", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu penghuni kamar 7 yang membantu mengangkat benda itu dari saluran. Bu Siti sudah membungkusnya dengan kantong plastik, tetapi kamu masih ingat bentuknya." },
    { judul: "Detektif DICE Tiba", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Para penghuni sepakat memanggil Detektif DICE agar tidak saling tuduh. Bantu ia mengenali benda itu lewat pertanyaan ya atau tidak." }
  ],

  lab: [
    { judul: "Sehari Sebelum Ujian Praktikum", ikon: ["gi:microscope", "mdi:test-tube"],
      teks: "Kak Nadia, asisten Laboratorium Biokimia, menyiapkan sampel untuk ujian praktikum besok pagi. Pukul 20.00 lab dikunci, dan semua alat sudah dicuci serta disusun rapi." },
    { judul: "Sampel Tercemar", ikon: ["gi:lab-coat", "gi:crime-scene-tape"],
      teks: "Pagi harinya semua sampel tercemar dan ujian terancam batal. Meja kerja berantakan, dan satu alat laboratorium berada di tempat yang sama sekali tidak seharusnya." },
    { judul: "Praktikan Terakhir", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu praktikan terakhir yang keluar dari lab malam itu. Saat kembali mengambil tas yang tertinggal, kamu melihat alat itu tergeletak di dekat rak sampel." },
    { judul: "Detektif DICE Tiba", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Kepala laboratorium meminta bantuan Detektif DICE. Ia akan bertanya tentang ciri-ciri alat itu. Ingat: di laboratorium, ketelitian adalah segalanya." }
  ],

  olahraga: [
    { judul: "Malam Sebelum Final", ikon: ["gi:trophy-cup", "gi:whistle"],
      teks: "Gedung Olahraga kampus sudah dihias untuk final antarfakultas besok pagi. Lapangan disapu bersih, dan perlengkapan pertandingan disusun di pinggir lapangan." },
    { judul: "Lapangan yang Disabotase", ikon: ["gi:soccer-ball", "gi:crime-scene-tape"],
      teks: "Pagi harinya lampu sorot pecah, net terpotong, dan papan pengumuman jatuh. Panitia menemukan satu benda di tengah lapangan, dan semua yakin benda itu dipakai pelaku." },
    { judul: "Panitia yang Berjaga", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu panitia yang berjaga malam itu dan sempat melihat benda itu sebelum tertidur di bangku penonton. Kini benda itu diamankan di ruang panitia." },
    { judul: "Detektif DICE Tiba", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Final harus tetap berjalan. Detektif DICE punya waktu terbatas untuk mengenali benda itu. Jawab pertanyaannya dengan jujur supaya pertandingan bisa dimulai tepat waktu." }
  ],

  arsip: [
    { judul: "Ruang Arsip Kepolisian", ikon: ["gi:full-folder", "gi:crime-scene-tape"],
      teks: "Petugas arsip yang ceroboh mencampur semua barang bukti dari enam kasus berbeda ke dalam satu lemari. Label-labelnya terlepas dan berserakan di lantai." },
    { judul: "Satu dari Ratusan", ikon: ["mdi:fingerprint", "gi:magnifying-glass"],
      teks: "Kamu satu-satunya petugas yang ingat satu barang bukti penting di antara semuanya. Barang itu harus dikenali sebelum sidang dimulai siang nanti." },
    { judul: "Ujian Terberat Detektif DICE", ikon: ["gi:magnifying-glass", "gi:handcuffs"],
      teks: "Kali ini Detektif DICE harus menyaring ratusan kemungkinan sekaligus. Di sinilah kecerdasan memilih pertanyaan benar-benar diuji." }
  ]
};
