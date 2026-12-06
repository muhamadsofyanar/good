# LuTug 2.7 Multiuser

Setiap akun memiliki tugas, proyek, pengaturan, serta cadangan sendiri. Server Node.js 24 menyimpan data di SQLite. Aplikasi menggunakan satu server dan satu volume persisten.

## Menjalankan di komputer lokal

Dari direktori yang berisi Dockerfile, jalankan:

    LOCAL_HTTP=1 docker compose up --build -d

Buka http://localhost:8080, pilih **Buat akun**, lalu gunakan **Masuk** pada kunjungan berikutnya. Alternatif tanpa Docker dengan Node.js 24:

    LOCAL_HTTP=1 node server.mjs

## Deployment HTTPS

Pada Coolify, gunakan Dockerfile, arahkan domain HTTPS ke port internal 8080 dan pasang volume persisten pada /app/data dengan izin tulis untuk pengguna node. Biarkan LOCAL_HTTP tidak disetel agar cookie sesi memerlukan HTTPS. Jika menggunakan Compose, reverse proxy pada host dapat meneruskan lalu lintas ke 127.0.0.1:8080. Gunakan satu replika. Registrasi terbuka untuk pengunjung. Sesi berlaku tujuh hari. Pemulihan kata sandi mandiri, penagihan, dan proyek bersama lintas akun belum tersedia.

## Migrasi dan penggunaan

Sebelum mengganti aplikasi lama, buka LuTug lama dari browser dan alamat asal, lalu ekspor JSON melalui Pengaturan. Setelah masuk ke akun tujuan di versi baru, impor berkas tersebut. Impor mengganti isi ruang kerja akun aktif. Arsip JSON mengandung data tugas, sehingga pemilik perlu menyimpannya secara privat.

Tunggu indikator Tersimpan sebelum menutup halaman. Jika koneksi terputus, aplikasi mencoba kembali selama tab terbuka. Jika dua tab mengubah versi yang sama, server menerima penyimpanan pertama dan menolak versi usang. Ekspor pekerjaan tab yang mengalami konflik, muat ulang, lalu terapkan perubahan yang diperlukan. Batas badan permintaan penyimpanan ialah 8 MiB, termasuk salinan sebelum impor jika ada.

## Verifikasi dan cadangan

Jalankan node verify.mjs dengan Node.js 24 dari direktori aplikasi. Pengujian membuat server sementara pada port 18765 dan basis data tersendiri.

Cadangkan volume secara rutin. Untuk salinan sistem berkas yang konsisten, hentikan layanan, salin seluruh direktori data, lalu jalankan kembali. Uji pemulihan dengan volume terpisah. Salinan harian di dalam aplikasi berada pada basis data yang sama.
