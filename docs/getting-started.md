# Menjalankan aplikasi

## Prasyarat

- Node.js 20.19 atau lebih baru pada major 20, atau 22.12 atau lebih baru
- npm
- Windows dengan akses ke Windows Credential Manager
- Akun GitHub dengan akses GitHub Copilot; autentikasi dapat memakai GitHub fine-grained PAT atau login Copilot CLI

## Development

1. Jalankan `npm install`.
2. Jalankan `npm test` untuk build dan menguji klien Azure DevOps.
3. Jalankan `npm start`.
4. Buka `http://127.0.0.1:4173` di browser.

Server hanya bind ke `127.0.0.1`. Port dapat diubah menggunakan variabel lingkungan `PORT` (1-65535).
Endpoint `GET /api/health` mengembalikan status server tanpa informasi rahasia.

## Koneksi Azure DevOps (fitur baca)

1. Masukkan nama organisasi Azure DevOps (bukan URL lengkap).
2. Masukkan PAT dengan izin baca project/team dan work item, lalu pilih **Hubungkan dan uji akses**.
3. PAT divalidasi sebelum disimpan di Windows Credential Manager. Setelah tersimpan, kolom PAT dapat dikosongkan untuk menghubungkan kembali.
4. Pilih project, lalu buka dropdown Team atau Sprint untuk mencari opsi di dalamnya. Dropdown User Story memfilter berdasarkan Area Path team dan sprint; centang satu atau lebih story, lalu ambil detail beserta child task yang sudah ada.
5. Gunakan **Hapus koneksi dan PAT tersimpan** untuk menghapus kredensial dari Credential Manager.

Jangan masukkan PAT ke source code, URL, file konfigurasi, atau log. Pengujian API otomatis menggunakan respons tiruan; koneksi ke organisasi Azure DevOps yang sebenarnya masih perlu divalidasi.

## Membuat usulan task dengan Copilot

1. Opsional: masukkan GitHub fine-grained PAT berawalan `github_pat_` di bagian **Autentikasi GitHub Copilot**, lalu pilih **Uji koneksi & simpan GitHub PAT**. Aplikasi memeriksa autentikasi dan ketersediaan model terlebih dahulu; token hanya disimpan di Windows Credential Manager jika uji berhasil. Uji ini tidak mengirim User Story. PAT Azure DevOps dan classic GitHub PAT tidak dapat dipakai untuk ini.
2. Jika tidak menyimpan GitHub PAT, pastikan Copilot CLI sudah login dengan akun GitHub yang memiliki akses Copilot.
3. Pilih User Story dan ambil detailnya.
4. Sebelum menekan **Buat usulan task dengan Copilot**, pastikan kebijakan organisasi mengizinkan pengiriman detail story ke layanan GitHub Copilot.
5. Tinjau usulan yang muncul. Aplikasi memvalidasi format hasil dan tidak membuat atau mengubah work item di Azure DevOps. Jika respons tidak valid, aplikasi meminta Copilot memperbaikinya satu kali; permintaan tambahan ini dapat menggunakan kuota Copilot.

Gunakan **Hapus GitHub PAT dan gunakan login Copilot CLI** untuk menghapus token tersimpan dan kembali ke autentikasi Copilot CLI. Jika proses gagal, periksa token atau login Copilot, akses/kuota akun, koneksi internet, serta kebijakan organisasi. Fitur edit, persetujuan, dan pembuatan task akan dikerjakan pada tahap berikutnya.
