# LuTug Premium 2.7

## Memperbarui dari 2.5

Ekspor JSON di Pengaturan, tutup tab lama, lalu deploy isi folder LuTug-2.7. Di Coolify pilih folder yang memuat Dockerfile sebagai direktori build dan port 80. Pertahankan protokol, domain, port dan profil browser agar data lutug:v1 tetap terbaca. Jika pindah alamat, impor JSON melalui Pengaturan. Impor mengganti data. Gunakan satu tab utama.

Untuk uji lokal jalankan python -m http.server 8080 dari folder ini dan buka http://localhost:8080. Untuk instalasi gunakan HTTPS atau localhost, buka sekali secara online dan pilih Instal aplikasi atau Tambahkan ke layar utama jika tersedia. HTML mandiri untuk mencoba fitur inti. PWA memerlukan paket lengkap.

## Mulai

- Ringkasan menjadi halaman awal. Ctrl+K mencari menu dan tugas. Papan Tulis dan Pomodoro tetap tersedia.
- Ketik “Kirim laporan besok jam 09.00 30 menit #kerja”. Periksa Inbox sebelum mengaktifkan tugas. Parser mengenali hari ini, besok, lusa, nama hari berikutnya, jam atau pukul, durasi menit dan tag sederhana. Jam dianggap waktu pengingat sekaligus tenggat.
- Detail tugas menyediakan tag, energi, lokasi, suasana hati, tujuan dan pengingat. Gunakan Daftar pintar atau Pilih sesuai situasi untuk menyaring.
- Kanban mendukung seret atau menu pindah. Matriks memakai bobot minimal 6 untuk penting dan tenggat paling lambat besok untuk mendesak. Pilihan manual mengunci posisi.
- Kalender menerima tugas yang diseret ke jam atau tanggal. Periksa formulir dan simpan blok. Di HP gunakan formulir langsung.
- Kebiasaan mencatat tujuh hari terakhir. Tujuan menghitung progres dari tugas terkait. Tahapan tahunan, bulanan dan mingguan ditulis manual. Catatan dan evaluasi tersimpan saat mengetik. Template membuat tugas aktif dengan satu langkah per baris.
- Evaluasi mingguan mencakup tujuh hari terakhir. Usia tugas dihitung sejak dibuat. Momentum menampilkan waktu fokus.
- Pengingat diperiksa selama halaman terbuka dan dapat terlambat jika browser tidur. Izinkan notifikasi di Cadangan & pengingat. Tidak ada push saat aplikasi ditutup.
- Sampah memulihkan tugas yang dihapus melalui fungsi hapus tugas. Reset seluruh data dan penghapusan catatan tidak masuk Sampah.
- Salinan lokal harian berganti otomatis dan dapat diunduh, begitu pula salinan sebelum impor. Ekspor JSON rutin ke tempat terpisah. Menghapus data situs dapat menghapus seluruh salinan lokal. Tidak ada sinkronisasi akun.

## Baru pada 2.7

- Ringkasan > Panduan membuka tur singkat. Menu kiri dapat disembunyikan lewat ikon menu. Pengaturan menyediakan jenis huruf dan tema ruang fokus. Aksen tersedia di Tampilan, cadangan & pengingat.
- Detail tugas menyediakan P1 (utama) hingga P4. Data lama memakai P3. Rencana cerdas menimbang prioritas, bobot dan tenggat lalu mengisi sisa slot sesuai anggaran menit setelah disetujui.
- Atur ulang Highlight memindahkan komitmen yang terlewat ke hari yang masih cukup dalam 14 hari, tanpa mengubah tenggat atau blok kalender. Penghitung penundaan mencatat perpindahan tanggal ke depan sejak versi ini.
- Pengulangan mendukung Senin sampai Jumat dan interval 1–365 hari. Jadwal bulanan mempertahankan tanggal asal bila tersedia. Hari libur nasional tidak dihitung.
- Momentum menyimpan target harian dan mingguan (mulai Senin), estimasi dibanding waktu timer, dan jam mulai sesi dengan akumulasi durasi terbesar. Jam mulai tersedia untuk sesi baru. Ini indikator waktu fokus, bukan ukuran kualitas hasil.
- Kebiasaan menampilkan 28 hari terakhir. Kalender > Ekspor .ics mengunduh blok dan tenggat aktif dalam waktu lokal. Impor ke aplikasi kalender merupakan salinan sekali ekspor.
- Untuk mencoba tanpa server, ekstrak ZIP lalu buka index.html. Untuk instalasi dan cache offline gunakan HTTPS atau localhost. Setelah upgrade muat ulang saat online.
