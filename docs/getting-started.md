# Menjalankan aplikasi

## Prasyarat

- Node.js 20.19 atau lebih baru pada major 20, atau 22.12 atau lebih baru
- npm
- Windows dengan akses ke Windows Credential Manager
- Akun GitHub dengan akses GitHub Copilot; autentikasi dapat memakai GitHub fine-grained PAT atau login Copilot CLI

## Development

1. Jalankan `npm install`.
2. Jalankan `npm test` untuk build dan menguji klien Azure DevOps.
3. Jalankan `npm start`. Perintah ini membangun ulang server sebelum menjalankannya agar route API selalu sesuai dengan source terbaru.
4. Buka `http://127.0.0.1:4173` di browser.

Server hanya bind ke `127.0.0.1`. Port dapat diubah menggunakan variabel lingkungan `PORT` (1-65535).
Endpoint `GET /api/health` mengembalikan status server tanpa informasi rahasia.

## Koneksi Azure DevOps

1. Masukkan nama organisasi Azure DevOps (bukan URL lengkap).
2. Masukkan PAT dengan izin baca project/team/work item dan izin work item write (`vso.work_write`), lalu pilih **Hubungkan dan uji akses**.
3. PAT divalidasi sebelum disimpan di Windows Credential Manager. Setelah tersimpan, kolom PAT dapat dikosongkan untuk menghubungkan kembali.
4. Pilih project, lalu buka dropdown Team atau Sprint untuk mencari opsi di dalamnya. Dropdown User Story memfilter berdasarkan Area Path team dan sprint; centang satu atau lebih story, lalu ambil detail beserta child task yang sudah ada.
5. Setelah meninjau usulan task, klik **Post ke Azure** pada task yang ingin dibuat. Task menjadi child dari User Story terkait, memakai Area Path dan Iteration Path User Story, serta ditugaskan kepada akun Azure DevOps pemilik PAT tersimpan. Jika identitas tersebut tidak dapat dipastikan, aplikasi membatalkan pembuatan alih-alih memakai nilai default. Tombol menampilkan animasi saat mengirim, lalu menunjukkan ID dan nonaktif setelah berhasil.
6. Jika child task dengan judul yang sama sudah ada, aplikasi tidak membuat duplikat dan tombol akan menunjukkan ID task yang ada. Jika posting gagal, pesan error ditampilkan dan tombol dapat dicoba kembali.
7. Gunakan **Hapus koneksi dan PAT tersimpan** untuk menghapus kredensial dari Credential Manager.

Posting membuat perubahan nyata di Azure DevOps. Pastikan project, User Story, dan usulan task benar sebelum menekan tombol. Jangan masukkan PAT ke source code, URL, file konfigurasi, atau log. Pengujian API otomatis menggunakan respons tiruan; koneksi ke organisasi Azure DevOps yang sebenarnya masih perlu divalidasi.

## Membuat usulan task dengan Copilot

1. Opsional: masukkan GitHub fine-grained PAT berawalan `github_pat_` di bagian **Autentikasi GitHub Copilot**, lalu pilih **Uji koneksi & simpan GitHub PAT**. Aplikasi memeriksa autentikasi dan ketersediaan model terlebih dahulu; token hanya disimpan di Windows Credential Manager jika uji berhasil. Uji ini tidak mengirim User Story. PAT Azure DevOps dan classic GitHub PAT tidak dapat dipakai untuk ini.
2. Gunakan **Cek koneksi GitHub Copilot** untuk menguji koneksi tanpa menyimpan token. Tombol menguji PAT yang sedang diinput (jika ada), jika tidak PAT tersimpan, atau login Copilot CLI bila PAT tidak tersedia. Uji ini hanya memeriksa autentikasi dan model yang tersedia, tanpa mengirim User Story.
3. Jika tidak menyimpan GitHub PAT, pastikan Copilot CLI sudah login dengan akun GitHub yang memiliki akses Copilot.
4. Pilih User Story dan ambil detailnya.
5. Pilih bahasa dan satu peran, lalu pilih salah satu cara pembagian: jumlah task dan jam per task yang sama untuk setiap story, atau total jam sprint dan maksimum task per story. Untuk peran developer FE, BE, atau full-stack, satu task per story dialokasikan sebagai **Support testing** untuk membantu menangani feedback tester tanpa menambah jumlah task rencana.
6. Pada mode sprint, jumlah task ditentukan proporsional terhadap Story Points relatif ke nilai terbesar (dibulatkan, minimal 1 dan maksimal sesuai pilihan). Story Points kosong atau nol menggunakan bobot 1. Setiap task memperoleh minimal 1 jam; sisa jam dibagi menurut bobot story dan dibulatkan menjadi jam bulat sehingga total tetap tepat. Total jam harus cukup untuk semua task. Aplikasi menetapkan estimasi tersebut, bukan mengandalkan perhitungan Copilot.
7. Sebelum menekan **Buat usulan task dengan Copilot**, pastikan kebijakan organisasi mengizinkan pengiriman detail story ke layanan GitHub Copilot.
8. Tinjau usulan yang muncul. Aplikasi memvalidasi format dan jumlah task; task tidak dibuat sampai tombol **Post ke Azure** diklik. Jika respons Copilot tidak valid, aplikasi meminta Copilot memperbaikinya satu kali; permintaan tambahan ini dapat menggunakan kuota Copilot.

Gunakan **Hapus GitHub PAT dan gunakan login Copilot CLI** untuk menghapus token tersimpan dan kembali ke autentikasi Copilot CLI. Jika proses gagal, periksa token atau login Copilot, akses/kuota akun, koneksi internet, serta kebijakan organisasi. Usulan belum dapat diedit sebelum dipost.
