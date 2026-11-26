# Menjalankan aplikasi

## Prasyarat

- Node.js 20 atau lebih baru
- npm

## Development

1. Jalankan `npm install`.
2. Jalankan `npm run build`.
3. Jalankan `npm start`.
4. Buka `http://127.0.0.1:4173` di browser.

Server hanya bind ke `127.0.0.1`. Port dapat diubah menggunakan variabel lingkungan `PORT` (1-65535).
Endpoint `GET /api/health` mengembalikan status server tanpa informasi rahasia.

Integrasi Azure DevOps dan Copilot belum tersedia pada fondasi ini. Jangan masukkan PAT atau kredensial ke source code, URL, atau log; penyimpanan kredensial akan ditambahkan melalui mekanisme aman sebelum integrasi dibuat.
