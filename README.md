# SS Shopee Price Scout — prototype riset pasar

Ekstensi Chrome lokal untuk meriset harga dari hasil Shopee yang sedang tampil, melihat histogram/mean/median/kuartil harga, dan mencoba hitung margin. Tidak di-deploy dan tidak mengubah stok atau data SS Online Inventory. Harga, sampel listing, HPP, dan pengaturan disimpan di `chrome.storage.local`. Analisis AI Alibaba opsional mengirim hanya sampel listing/ulasan terpilih setelah tombol analisis ditekan; HPP, fee, voucher, dan harga toko sendiri tidak dikirim.

## Cara memakai

Alur panel mengikuti urutan kerja: **1 Cari & ambil → 2 Listing hasil riset → 3 Sebaran harga**. Analisis AI, terlaris, ulasan, dan simulasi HPP adalah bagian tambahan.

1. Buka panel, masukkan kata kunci (mis. `PI 100 kartonan`), lalu klik **Cari di Shopee**.
2. Saat hasil pencarian Shopee terbuka, klik **Ambil hasil yang terlihat**.
3. Pada **2 · Listing hasil riset**, klik **Pilih semua** bila ingin memasukkan semua kartu. Lalu keluarkan listing yang berbeda produk, variasi, atau jumlah isi; hanya yang dicentang dipakai untuk perbandingan.
4. Pada **3 · Sebaran harga pasar**, baca P25–P75, mean, median, rentang penuh, dan histogram. Statistik tetap dihitung lokal.
5. Jika ingin ringkasan AI, buka **Analisis AI opsional**, tekan **Periksa koneksi & daftar model**, pilih model (default uji `qwen3.7-flash` bila tersedia), lalu **Analisis sampel**. Setujui konfirmasi untuk mengirim listing/ulasan terpilih ke Alibaba; HPP, fee, voucher, dan harga toko sendiri tidak dikirim.
6. Untuk angka 30 hari, buka etalase toko → **Terlaris**, pilih mode etalase terlaris sebelum mengambil listing. Angka di pencarian biasa tidak otomatis dianggap angka 30 hari. Untuk ulasan, buka listing bestseller, scroll ke ulasan lalu klik **Ambil ulasan yang tampil**.
7. Buka **Simulasi HPP / profit opsional** hanya bila ingin menghitung batas HPP atau margin; jumlah isi pcs boleh bilangan bulat bebas (mis. 5, 60, atau 100).

Klik **Cari di Shopee** untuk kata kunci lain; tangkapan tiap kata kunci tersimpan lokal terpisah. Tombol **Hapus hasil kata kunci ini** menghapus sampel lokal untuk kata kunci yang sedang dibuka setelah konfirmasi.

## Cara hitung dan batas data

- Rentang umum adalah persentil 25 sampai persentil 75 (50% bagian tengah data yang dipilih). Histogram menunjukkan jumlah listing per kelompok harga. Mean, median, dan min–maks juga ditampilkan. Angka ini adalah distribusi empiris; ekstensi tidak menyebut distribusi normal atau membuat kurva normal tanpa uji statistik.
- Sampel hanya kartu produk yang terbaca pada halaman Shopee aktif. Hasil pencarian mungkin perlu di-scroll agar lebih banyak listing muncul. Shopee dapat mengubah markup sehingga pembacaan dapat gagal.
- Jumlah isi/variasi tidak selalu ada pada kartu. Pengguna harus membuka listing dan menandai sendiri produk, variasi, dan kuantitas identik. Penjualan yang terbaca adalah angka total listing, bukan penjualan per variasi.
- Isi paket di simulasi bebas berupa bilangan bulat pcs >= 1. Jika HPP kosong, hasilnya batas HPP impas per pcs, bukan estimasi biaya produksi aktual. Jika ada HPP, estimasi profit mengikuti rumus kalkulator Cek Margin yang tersedia: harga setelah voucher dikurangi fee atas harga tersebut dan HPP total plus biaya tetap. Voucher pada prototipe berupa input persen dan nominal sederhana.
- Beban awal 28–30% mengikuti asumsi pengguna, bukan tarif Shopee yang diverifikasi. Harga toko sendiri dimasukkan manual; belum ada sambungan ke akun Seller, katalog, HPP, atau riwayat harga.

## Analisis AI opsional · Alibaba

- Model uji default: `qwen3.7-flash`. Analisis hanya membuat ringkasan pola/tema; mean, median, dan sebaran harga dihitung lokal.
- Bridge memakai konfigurasi Alibaba Model Studio lokal dan hanya mengizinkan inference saat kuota gratis tersisa serta **Free Quota Only** terverifikasi. Jika kuota habis/tidak terverifikasi, tombol analisis terkunci atau provider menolak; tidak ada fallback berbayar.
- Jika status mengatakan bridge belum siap, jalankan `Start-Alibaba-Bridge.cmd` dari folder ekstensi sekali, lalu tekan **Periksa koneksi & daftar model**. Jangan menyalakan billing untuk melewati blokir.
- Tombol **Analisis sampel** meminta konfirmasi sebelum data terpilih dikirim. Maksimum 60 listing dan 30 ulasan; HPP, fee, voucher, dan harga toko sendiri tidak masuk payload.
- Tutup jendela bridge lokal untuk menghentikannya. Jangan menyalin API key ke chat, kode, atau ZIP; key tidak ditampilkan oleh panel.
- Bridge lokal mengikat hanya ke `127.0.0.1:38127`, menerima origin ekstensi Chrome, dan memakai endpoint region Singapore.

## Pasang / muat ulang

1. Ekstrak ZIP ke folder biasa jika memasang dari paket.
2. Buka `chrome://extensions`, aktifkan Developer mode.
3. Klik **Load unpacked** dan pilih folder `shopee-research-extension`.
4. Jika sudah dipasang dari folder itu, klik tombol reload pada kartu ekstensi setelah file diperbarui.

Butuh Chrome dengan Side Panel (Chrome 114+). Bridge Alibaba lokal memakai PowerShell bawaan Windows; koneksi Seller API/inventaris belum tersedia.
