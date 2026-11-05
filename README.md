# SS Shopee Price Scout 0.6.7

Ekstensi Chrome lokal untuk riset listing Shopee. Tidak tersambung inventaris atau Seller API.

## Alur pemakaian
1. Isi kata kunci dan buka pencarian Shopee.
2. Ambil hasil yang terlihat. Daftar riset hanya menampilkan listing dengan total terjual minimal 500; prioritas 1.000.
3. Klik **Pilih semua**: seluruh listing yang tampil dihitung dalam statistik. Batalkan pilihan yang tidak sesuai.
4. Masukkan **HPP barang sekali** dan **fee Shopee**, default **28%**, yang bebas Anda ubah. HPP memakai satuan yang sama dengan harga listing. Konversi karton/pak dilakukan di tool internal Anda.
5. Mean, median, P25–P75 dan histogram langsung memakai harga listing terpilih tanpa konversi. Simulasi profit memakai harga rata-rata setelah voucher, dikurangi fee, biaya tetap sekali, dan HPP sekali.

HPP serta pengaturan disimpan lokal. Fee 28% adalah asumsi Anda, bukan tarif platform yang diverifikasi. Pengaturan fee baru terpisah dari rentang fee versi lama, tanpa menghapus data lama.

## Batas data
Harga kartu belum tentu mewakili varian atau promo yang Anda perlukan; keluarkan listing yang tidak sebanding. Tidak ada input varian/isi/harga ulang atau checkbox konfirmasi tambahan.
Angka terjual adalah label total listing, bukan penjualan per varian. Label ringkas merupakan batas bawah tampilan. Penjualan 30 hari **belum terverifikasi** karena ekstraksi bukti periode bertanggal belum tersedia.
Ulasan produk hanya diringkas bila URL sumber sama dengan listing yang dipilih. Sinyal layanan dari ulasan produk bukan rating resmi toko; reputasi resmi toko belum tersedia.
Data lama tidak dimigrasi atau dihapus otomatis. Cuplikan tanpa sumber tidak dianalisis.

## AI opsional
Bridge Alibaba di 127.0.0.1:38127 hanya dipakai setelah pemeriksaan koneksi dan konfirmasi analisis. Hanya sampel listing/ulasan dan statistik yang dikirim; HPP, fee, voucher dan harga toko sendiri tidak dikirim. Wajib kuota gratis dan Free Quota Only terverifikasi; tidak ada fallback berbayar. Konfigurasi private dan API key tidak disertakan paket.

## Memasang
Ekstrak ZIP, buka chrome://extensions, aktifkan Developer mode, pilih Load unpacked dan folder yang berisi manifest.json. Untuk update, ganti berkas folder lama lalu Reload dan refresh tab Shopee. Chrome 114+.
Push GitHub tidak otomatis memasang ekstensi. Tidak ada publikasi Web Store.

## Verifikasi pengembang
Jalankan `node tests/research.test.cjs`, kemudian `powershell -NoProfile -File Build.ps1`. Tidak perlu npm install. Build membuat ZIP dengan daftar berkas eksplisit dan menolak menimpa ZIP lama.
Tes otomatis memakai simulasi DOM dan Chrome API. Pengambilan langsung dari Shopee dan pemuatan Chrome tetap memerlukan uji manual.

## Updater lokal opsional
Updater Windows membaca channel branch codex/price-scout-0.5.0 setiap 15 menit melalui GitHub CLI. Koneksi GitHub Codex tidak dipakai sebagai kredensial helper. Login GitHub CLI diperlukan sekali.
Hanya 11 berkas ekstensi pada scout-release.json yang diterapkan setelah hash cocok. Berkas private dan data chrome.storage tidak disentuh. Perubahan lokal atau izin baru memblokir update. Cadangan/status tersimpan pada direktori helper lokal.
Versi manifest wajib dinaikkan. Setelah tes riset, Test-Updater.ps1 dan Build.ps1 lolos, jalankan updater/Make-Release.ps1 lalu push source beserta scout-release.json ke channel. Push yang tidak memperbarui indeks rilis tidak menerapkan perubahan.
Reload otomatis memerlukan bootstrap versi 0.5.2 dan Reload Chrome sekali. Setelah itu helper menandai transaksi selesai; ekstensi memeriksa marker lokal tiap menit. Tab Shopee yang sudah terbuka tetap perlu di-refresh agar content script baru berjalan. Chrome tidur/offline dapat menunda pembaruan.
Tidak ada Web Store/deployment publik. Helper berjalan tersembunyi pada sesi Windows dan dimulai melalui shortcut Startup pengguna. Untuk berhenti, buat berkas stop-updater di folder helper dan hapus shortcut Startup SS Price Scout Updater.lnk. Pemeriksaan berhenti pada siklus berikutnya. Task Scheduler percobaan dinonaktifkan. Script helper sendiri tidak memperbarui dirinya otomatis.

## Versi 0.6.0 · pencarian, ulasan dan judul
- Bagian Terlaris 30 hari per etalase dinonaktifkan. Pencarian memakai keyword, page=0 dan sortBy=sales; urutan terlaris tidak membuktikan periode penjualan.
- Label Terjual/Bln dipertahankan sebagai bulanan. Listing tanpa angka total terjual belum dapat lolos syarat total ≥500 untuk statistik harga. Judul listing bulanan tetap bisa menjadi bahan pola kata, terpisah dari sampel harga.
- Panel pola kata memakai judul hasil sortBy=sales yang tertangkap pada kata kunci aktif; URL produk dideduplikasi. Frekuensi kata/frasa menunjukkan jumlah listing yang menyebutnya, bukan volume pencarian. Jumlah toko hanya dihitung dari nama toko yang terbaca, bukan verifikasi status top seller resmi.
- Isi nama produk sendiri untuk draf judul dasar dan kandidat frasa berulang. Kandidat opsional wajib diperiksa kesesuaiannya; sistem tidak memverifikasi BPOM, keaslian, manfaat, ukuran atau merek.
- Pembaca ulasan mendukung container review dan fallback terstruktur; respons penjual dipisahkan. Tanggal dan varian disimpan bila terbaca. Cuplikan bertaut sumber tampil walau listing belum dipilih; AI tetap dibatasi pada identitas produk terpilih dengan pencocokan URL kanonis.
- Selector DOM Shopee bisa berubah. Tes memakai fixture; keberhasilan pada halaman Shopee aktif belum diverifikasi. Jika gagal, status menyebut markup belum terbaca, bukan menyimpulkan tidak ada ulasan.
