# Menjalankan aplikasi

## Prasyarat

- Node.js 20 atau lebih baru
- npm
- Windows dengan akses ke Windows Credential Manager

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

Jangan masukkan PAT ke source code, URL, file konfigurasi, atau log. Aplikasi belum membuat atau mengubah work item dan belum terhubung ke Copilot. Pengujian API otomatis menggunakan respons tiruan; koneksi ke organisasi Azure DevOps yang sebenarnya masih perlu divalidasi.
