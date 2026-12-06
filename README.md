# LuTug 3.7 Multiuser

Setiap akun memiliki tugas, proyek, pengaturan, serta cadangan sendiri. Server Node.js 24 menyimpan data di SQLite. Aplikasi menggunakan satu server dan satu volume persisten.

## Menjalankan di komputer lokal

Siapkan pengirim email sesuai bagian “Email akun dan pengingat”. Dari direktori yang berisi Dockerfile, jalankan:

    LOCAL_HTTP=1 docker compose up --build -d

Buka http://localhost:8080, pilih **Buat akun**, lalu gunakan **Masuk** pada kunjungan berikutnya. Alternatif tanpa Docker dengan Node.js 24:

    LOCAL_HTTP=1 node server.mjs

## Deployment HTTPS

Pada Coolify, gunakan Dockerfile, arahkan domain HTTPS ke port internal 8080 dan pasang volume persisten pada /app/data dengan izin tulis untuk pengguna node. Biarkan LOCAL_HTTP tidak disetel agar cookie sesi memerlukan HTTPS. Jika menggunakan Compose, reverse proxy pada host dapat meneruskan lalu lintas ke 127.0.0.1:8080. Gunakan satu replika. Registrasi terbuka untuk pengunjung. Sesi berlaku tujuh hari. Pemulihan mandiri memakai email terverifikasi.

## Migrasi dan penggunaan

Sebelum mengganti aplikasi lama, buka LuTug lama dari browser dan alamat asal, lalu ekspor JSON melalui Pengaturan. Setelah masuk ke akun tujuan di versi baru, impor berkas tersebut. Impor mengganti isi ruang kerja akun aktif. Arsip JSON mengandung data tugas, sehingga pemilik perlu menyimpannya secara privat.

Tunggu indikator Tersimpan sebelum menutup halaman. Jika koneksi terputus, aplikasi mencoba kembali selama tab terbuka. Jika dua tab mengubah versi yang sama, server menerima penyimpanan pertama dan menolak versi usang. Ekspor pekerjaan tab yang mengalami konflik, muat ulang, lalu terapkan perubahan yang diperlukan. Batas badan permintaan penyimpanan ialah 8 MiB, termasuk salinan sebelum impor jika ada.

## Verifikasi dan cadangan

Jalankan node verify.mjs dengan Node.js 24 dari direktori aplikasi. Pengujian membuat server sementara pada port 18765 dan basis data tersendiri.

Cadangkan volume secara rutin. Untuk salinan sistem berkas yang konsisten, hentikan layanan, salin seluruh direktori data, lalu jalankan kembali. Uji pemulihan dengan volume terpisah. Salinan harian di dalam aplikasi berada pada basis data yang sama.

## Integrasi dan agenda (2.8)

Buka Pengaturan → Integrasi & ringkasan tugas. Pilih kanal, isi token dan satu tujuan, lalu simpan. Mailketing memerlukan email pengirim dari domain terverifikasi. Starsender menggunakan Device API Key. Untuk Telegram, isi token bot dan Chat ID. Pilih agenda hari ini atau tujuh hari, baca pratinjau, lalu tekan Kirim ringkasan. Pengiriman manual memakai tujuan tersimpan dan dapat memakai kuota penyedia.

Konfigurasi disimpan per akun. Cadangkan seluruh volume data termasuk connections.key bersama basis data untuk memulihkan koneksi. Ekspor JSON ruang kerja hanya berisi data aplikasi. Putuskan menghapus konfigurasi kanal pada akun aktif.

## Agenda dan produktivitas (2.9)

Di Pengaturan → Integrasi & ringkasan tugas, pilih tiga prioritas hari ini atau review tujuh hari terakhir. Salin ringkasan untuk digunakan sendiri. Untuk pengiriman otomatis, simpan kanal terlebih dahulu, centang Aktifkan, pilih jam dan WIB/WITA/WIT, lalu simpan jadwal. Server harus aktif pada menit yang dipilih. Agenda otomatis memakai tugas yang sudah tersimpan di server. Setiap kanal menampilkan lima percobaan pengiriman terbaru. Status diterima penyedia berarti permintaan disetujui layanan. Jadwal yang terlewat saat server mati tidak dikirim susulan.

## LuTug 3.0

Pengaturan → Integrasi & ringkasan tugas → pilih kanal tersimpan → Pengingat tugas aktif. Pilih waktu dan zona tenggat lalu simpan. Pengingat memakai tugas aktif dengan tanggal dan jam tenggat yang sudah tersimpan. Setiap tugas dapat mengikuti default kanal, memilih waktu lain, atau mematikan pengingat eksternal. Server harus berjalan. Pengingat yang terlewat kurang dari satu jam dapat menyusul; pengingat pendahuluan berakhir saat tenggat tiba. Percobaan dengan hasil tidak pasti tidak dikirim ulang otomatis.

Quick Add di kolom Inbox menampilkan pratinjau saat mengetik. Contoh: “Review laporan setiap Jumat jam 9 selama 45 menit #kantor” atau “Kumpulkan laporan dua minggu lagi”. Enter memasukkan tugas ke Inbox; aktifkan tugas agar pengingat server berjalan.

## LuTug 3.1

Buka Ringkasan → Antrean fokus. Tambahkan tugas aktif, atur urutan, atau buka timer untuk satu tugas. Estimasi selesai dihitung sejak antrean dibuka dari durasi rencana tiap tugas dan jeda lima menit antartugas. Urutan disimpan pada akun. Tugas selesai otomatis tersembunyi.

Evaluasi mingguan → Tindak lanjut menampilkan tugas aktif yang lewat tenggat atau berusia minimal 14 hari. Ubah tanggal langsung atau buka detail tugas.

## LuTug 3.2

Ketik tugas di Quick Add. Enter atau tombol plus menyimpan ke Inbox. Aktifkan langsung membuat tugas aktif dan membuka detailnya. Bagian Jadwal pengingat di server menggunakan tugas yang telah tersimpan beserta aturan tiap kanal. Tekan Periksa lagi untuk memperbarui status. Sudah diproses menandakan percobaan pengiriman telah dicatat.

Pengaturan → Integrasi → pilih kanal, simpan tujuan, lalu pilih Kirim pesan tes. Konfirmasi sebelum pengiriman. Periksa pesan pada perangkat tujuan. Jalankan node verify.mjs dan node verify-reminders.mjs untuk verifikasi lokal tanpa menghubungi penyedia.

## Email akun dan pengingat (3.2.1)

Tetapkan MAILKETING_TOKEN dan MAILKETING_FROM di lingkungan server (atau .env di samping docker-compose.yml). Gunakan alamat pengirim yang telah diverifikasi di Mailketing. Terapkan dengan docker compose up -d --build menggunakan volume data yang sama. Kode pendaftaran dan pemulihan berlaku 10 menit, dengan lima kesempatan memasukkan kode dan jeda pengiriman ulang satu menit.

Pengguna lama dapat masuk seperti biasa. Pilih “Kaitkan email akun lama” pada halaman masuk, masukkan kredensial saat ini dan verifikasi email sebelum memerlukan pemulihan. Pengingat tugas menggunakan konfigurasi per pengguna di Pengaturan → Integrasi. Simpan kanal, tes pengiriman, lalu aktifkan aturan pengingat. Untuk ringkasan harian, pilih jam dan zona waktu. Server dapat menyusulkan ringkasan pada hari yang sama hingga kurang dari satu jam setelah jadwal.

Pengujian lokal (Node 24): node verify.mjs dan node verify-reminders.mjs. Pengujian akun menggunakan simulasi Mailketing.

## 3.2.2 — Halaman akun

Perubahan hanya pada login.html dan catatan ini. Gunakan konfigurasi email serta volume data lama. Untuk menggabungkan ke rilis berikutnya, salin login.html sebelum build. Tidak perlu migrasi basis data.

## LuTug 3.5 — Fokus target

Buka Ringkasan → Fokus target → Tujuan. Buat target dengan tanggal opsional, lalu tambahkan langkah dan estimasi menitnya. Tugas lama dapat dikaitkan melalui detail tugas → Tujuan. Kembali ke Ringkasan dan pilih target utama. Anda dapat mengganti fokus kapan saja.

Saran memilih satu langkah aktif berdasarkan prioritas, bobot, dan tenggat tugas yang muat dalam sisa anggaran menit. Tugas yang menunggu, didelegasikan, ditunda, atau sudah menjadi highlight dilewati. Tekan “Jadikan highlight hari ini” untuk memasukkannya ke papan. Atur waktu tersedia di Rencana cerdas. Progres menghitung tugas terkait yang selesai.

Untuk memperbarui instalasi Docker, gunakan sumber baru dengan konfigurasi dan volume lama, lalu jalankan docker compose up -d --build.

## LuTug 3.6 — Minggu Ini

Buka Minggu Ini dari menu atau Ringkasan. Masukkan waktu tersedia setelah agenda tetap dan cadangan, dalam menit. Untuk setiap tujuan, tulis ukuran keberhasilan, centang prioritas minggu ini, lalu isi komitmen dan jatah waktu. Hanya alokasi target yang dicentang masuk perhitungan. Selisih kapasitas ditampilkan saat mengetik. Tekan Simpan rencana mingguan untuk menyimpan semua perubahan.

Ukuran keberhasilan mengikuti tujuan lintas minggu. Prioritas, komitmen, alokasi, dan kapasitas disimpan per akun untuk minggu Senin–Minggu menurut tanggal lokal. Minggu baru dimulai kosong. Data pengguna 3.5 dapat dipakai dengan volume yang sama.

## LuTug 3.7 — Ceritakan target saya

Isi OPENAI_API_KEY di environment server atau .env di sebelah docker-compose.yml. Pilihan OPENAI_MODEL menggunakan gpt-4o-mini secara default. Gunakan docker compose up -d --build dengan volume lama. Akun yang masuk dapat menggunakan layanan dengan biaya API pada kunci server.

Buka Ceritakan target saya. Pilih tujuan atau buat tujuan baru, ceritakan kebutuhan dan waktu, lalu minta usulan. Anda dapat menyunting hasil, kinerja, proses, tugas, estimasi dan tanda selesai atau meminta revisi. Saat disimpan, tugas pilihan menjadi aktif, terhubung ke tujuan, dan menitnya ditambahkan ke jatah tujuan minggu ini. Periksa sisa kapasitas di Minggu Ini. Usulan sementara hilang jika halaman dimuat ulang.

## 3.7.1 — Coding Portal

Tambahkan CODING_PORTAL_API_KEY=xxxx di .env lalu ganti xxxx dengan token lengkap. Jalankan docker compose up -d --build. Jika token portal terisi, LuTug menggunakan Coding Portal dan mengambil model pertama dari daftar akun. Opsional: isi CODING_PORTAL_MODEL dengan ID model pilihan.

## 3.8 — Pecah lagi
Pada usulan AI atau detail tugas, pilih Pecah lagi, masukkan menit yang tersedia, lalu pilih usulan untuk ditambahkan. Langkah tersimpan sebagai checklist tugas induk dan menggunakan anggaran waktu induk. Untuk tugas aktif, buka Mulai Lumat · Checklist lalu pilih Kerjakan sekarang di samping langkah. Sesi penuh mencentang langkah otomatis. Sesi yang diakhiri lebih awal mencatat waktu dan langkah tetap terbuka. Pengguna juga dapat menandai langkah secara manual. Gunakan konfigurasi AI dan volume data 3.7.1 saat memperbarui.
