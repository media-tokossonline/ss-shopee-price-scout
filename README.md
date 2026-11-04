# SS Shopee Price Scout 0.5.1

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
