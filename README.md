# Shopee Seller Intel

Satu proyek aktif pengganti SS Price Scout. Extension berada di extension/; backend satu-satunya adalah Supabase Edge Function di cloud/supabase/. Provider lama adalah **Groq**, bukan Grok/xAI. Riwayat Price Scout tetap ada di commit sebelum penggantian ini.

## Lanjut di komputer rumah

1. Clone repository ini dan gunakan branch main.
2. Chrome: chrome://extensions -> Developer mode -> Load unpacked -> pilih folder extension.
3. Nonaktifkan extension Price Scout lama, jangan Remove jika masih memerlukan data riset lamanya. Updater lama tidak dipakai oleh struktur proyek baru ini.
4. Refresh tab Shopee. Gunakan toolbar Seller Intel.
5. Jalankan npm test dengan Node.js 22+. Tidak perlu npm install untuk tes lokal.

## AI Supabase / Groq

Backend menggunakan proyek Supabase yang sama, model server tetap openai/gpt-oss-120b sebagaimana kode lama. Model/provider dipilih server, bukan browser. Login melalui bagian AI opsional di tab Pasar. Sampel dikirim hanya setelah persetujuan dan klik Analisis; maksimal20 ulasan, bintang1–3, teks15–300 karakter. Review media tanpa teks belum didukung. Kunci Groq/service-role tidak berada di extension atau repository. Public publishable key bukan kunci rahasia.

Extension baru dapat memiliki ID berbeda per folder/komputer. Tambahkan origin chrome-extension://ID ke SCOUT_ALLOWED_ORIGINS di Supabase melalui pengelola server sebelum koneksi dapat bekerja. Jangan menghapus origin yang masih diperlukan. Login diulang pada komputer rumah; token tidak disinkronkan lewat Git. Anggota, flag AI, ledger kuota dan konfigurasi GROQ_API_KEY harus sudah valid.

Kode sambungan AI sudah disiapkan; belum diuji dengan inferensi nyata atau dideploy dalam penggantian ini. Tidak ada aktivasi biaya atau perubahan database. Pertahankan pengaman pada cloud/SETUP.md. Judul masih memakai draf lokal, belum AI.

## Status

Riset lokal: DOM yang terlihat, maksimal50 listing, tidak menembus login/CAPTCHA. Preview scraping belum diklaim lengkap untuk semua variasi markup Shopee. Pengujian dan pekerjaan scraping lanjutan tercatat dalam HANDOFF.txt.
