# Timeline Pengerjaan Aplikasi Generator Task Azure DevOps

## Ringkasan

Estimasi pengerjaan MVP adalah **15 hari kerja (sekitar 3 minggu)** untuk satu developer yang dapat fokus mengerjakan aplikasi. Tambahkan **buffer 2 hari kerja** bila akses Azure DevOps, autentikasi Copilot, atau kebijakan organisasi perlu diselesaikan lebih dahulu.

Timeline ini dihitung relatif dari hari mulai (H1), bukan tanggal kalender tertentu. Estimasi dapat berubah setelah akses dan integrasi diuji.

## Asumsi

- Cakupan mengikuti [spesifikasi aplikasi](./app-spec.md).
- Aplikasi digunakan oleh satu pengguna di satu laptop Windows.
- Pengguna memiliki akses ke project Azure DevOps dan Copilot CLI.
- Organisasi mengizinkan penggunaan Copilot untuk menganalisis konten User Story.
- MVP menggunakan aplikasi lokal berbasis TypeScript/Node.js.
- Task hanya dibuat setelah pengguna meninjau dan mengonfirmasi usulan.

## Jadwal

| Periode | Fokus | Pekerjaan utama | Hasil |
|---|---|---|---|
| H1 | Persiapan dan validasi akses | Konfirmasi alur kerja, cek akses Azure DevOps, uji login Copilot CLI dan SDK, sepakati field Task yang akan diisi | Risiko akses teridentifikasi; keputusan teknis dan field mapping awal |
| H2-H3 | Kerangka aplikasi lokal | Buat struktur project, UI dasar, backend lokal, konfigurasi development, bind ke `127.0.0.1`, dan penanganan error dasar | Aplikasi dapat dijalankan secara lokal |
| H4-H6 | Integrasi Azure DevOps untuk membaca data | Uji autentikasi, ambil project/team/sprint, cari User Story berdasarkan ID, baca acceptance criteria dan child tasks | Data story dan sprint tampil di aplikasi |
| H7-H8 | Integrasi Copilot | Hubungkan Copilot SDK, susun instruksi analisis, minta output terstruktur, validasi hasil dan kondisi respons tidak valid | Usulan task dapat dibuat dari satu User Story |
| H9-H10 | UI review dan pengeditan | Tampilkan detail story, usulan task, asumsi, duplikasi potensial; izinkan pengguna mengedit dan memilih task | Pengguna dapat meninjau dan mengubah usulan sebelum dibuat |
| H11-H13 | Pembuatan task di Azure Boards | Buat Task sebagai child dari User Story, isi iteration path sprint pilihan, pertahankan sprint story, tangani duplikasi dan kegagalan per task | Task yang disetujui berhasil dibuat dan ditautkan |
| H14-H15 | Pengujian, perbaikan, dan panduan penggunaan | Uji alur end-to-end dengan data aman, uji error dan koneksi, tinjau keamanan kredensial, tulis instruksi menjalankan aplikasi | MVP siap dicoba pengguna |
| H16-H17 (buffer) | Buffer risiko | Waktu cadangan untuk masalah permission, autentikasi, field Azure DevOps khusus, atau revisi hasil uji pengguna | Risiko integrasi yang tidak terduga dapat ditangani |

## Checklist progres (per 26 November 2026)

### H1 — Persiapan dan validasi akses

- [ ] Konfirmasi alur kerja.
- [ ] Cek akses Azure DevOps.
- [ ] Uji login Copilot CLI dan SDK.
- [ ] Sepakati field Task yang akan diisi.

### H2-H3 — Kerangka aplikasi lokal

- [x] Buat struktur project TypeScript/Node.js.
- [x] Buat UI dasar aplikasi.
- [x] Buat backend lokal dengan endpoint health.
- [x] Tambahkan konfigurasi development dan panduan menjalankan aplikasi.
- [x] Bind server ke `127.0.0.1`.
- [x] Tambahkan penanganan error dasar.
- [x] Build, type-check, dan smoke test aplikasi berhasil.

### H4-H6 — Integrasi Azure DevOps untuk membaca data

- [ ] Validasi autentikasi dengan organisasi Azure DevOps sebenarnya.
- [x] Implementasikan pengambilan project, team, dan sprint.
- [x] Tambahkan pencarian pada pilihan team dan sprint.
- [x] Implementasikan pencarian User Story berdasarkan ID.
- [x] Tampilkan User Story dalam dropdown multi-select, difilter berdasarkan Area Path team dan sprint terpilih.
- [x] Baca judul, deskripsi, acceptance criteria, tags, iteration path, dan child tasks.
- [x] Uji klien REST API dengan respons tiruan, termasuk penolakan PAT.

Catatan: uji akses live masih menunggu organisasi dan PAT yang diizinkan.

### H7-H8 — Integrasi Copilot

- [x] Hubungkan Copilot SDK menggunakan login Copilot CLI atau GitHub fine-grained PAT tersimpan.
- [x] Susun instruksi analisis serta format output terstruktur untuk task per story.
- [x] Validasi hasil Copilot dan tampilkan error jika respons tidak valid.

Catatan: SDK berjalan dalam mode tanpa tools dan tidak membuat perubahan Azure DevOps. Uji generate dengan akun Copilot sebenarnya masih perlu dilakukan.

### H9-H10 — UI review dan pengeditan

- [ ] Tampilkan detail story, usulan task, asumsi, dan potensi duplikasi.
- [ ] Izinkan pengguna mengedit dan memilih task.

### H11-H13 — Pembuatan task di Azure Boards

- [ ] Buat Task sebagai child dari User Story.
- [ ] Isi iteration path dengan sprint pilihan tanpa mengubah sprint User Story.
- [ ] Tangani duplikasi dan kegagalan per task.
- [ ] Tampilkan hasil pembuatan task yang disetujui.

### H14-H15 — Pengujian dan panduan penggunaan

- [ ] Uji alur end-to-end dengan data aman.
- [ ] Uji error dan koneksi.
- [ ] Tinjau keamanan kredensial.
- [ ] Lengkapi panduan penggunaan setelah integrasi tersedia.

### H16-H17 — Buffer risiko

- [ ] Tangani risiko permission, autentikasi, field Azure DevOps, atau revisi hasil uji.

## Milestone dan kriteria selesai

### Milestone 1 — Akses dan kerangka lokal siap (akhir H3)

- Aplikasi dapat dijalankan di laptop.
- Server hanya menerima koneksi lokal.
- Akses Copilot dan Azure DevOps telah diuji atau hambatannya terdokumentasi.

### Milestone 2 — Story dan usulan task tersedia (akhir H8)

- Aplikasi dapat mengambil User Story dan sprint.
- Copilot menghasilkan usulan task dengan format yang dapat divalidasi.
- Kegagalan akses, story tidak ditemukan, atau output AI tidak valid menghasilkan pesan yang jelas.

### Milestone 3 — Review dan pembuatan task selesai (akhir H13)

- Pengguna dapat mengedit dan memilih usulan task.
- Task dibuat hanya setelah konfirmasi pengguna.
- Task terhubung ke User Story dan menggunakan sprint pilihan.
- Sprint User Story tidak berubah.

### Milestone 4 — MVP siap diuji (akhir H15)

- Alur utama lulus pengujian end-to-end.
- Kredensial tidak disimpan di source code atau log.
- Panduan menjalankan aplikasi dan konfigurasi awal tersedia.
- Pengguna dapat melihat status dan tautan task yang berhasil dibuat.

## Dependensi dan risiko

| Risiko/dependensi | Dampak | Mitigasi |
|---|---|---|
| Pengguna belum memiliki izin Azure DevOps untuk membaca atau membuat work item | Integrasi tertunda | Uji akses pada H1 dan gunakan project aman untuk pengembangan |
| Kebijakan organisasi membatasi Copilot SDK atau penggunaan data story | Analisis AI tidak dapat digunakan | Konfirmasi kebijakan sebelum mengirim konten story ke Copilot |
| Copilot SDK atau autentikasi lokal memerlukan konfigurasi tambahan | Jadwal integrasi AI bertambah | Buat uji koneksi minimal pada H1-H3 sebelum membangun alur lengkap |
| Field atau process template Azure DevOps berbeda antar project | Pemetaan Task perlu penyesuaian | Validasi field wajib di project target sebelum H11 |
| User Story tidak memiliki acceptance criteria yang cukup | Usulan task kurang akurat | Tampilkan asumsi dan minta pengguna meninjau atau memperbaiki story |
| Task serupa sudah ada | Risiko duplikasi | Tampilkan child tasks yang ada dan minta konfirmasi atas kemungkinan duplikasi |

## Di luar estimasi MVP

Hal berikut dapat dijadwalkan sebagai fase lanjutan setelah MVP diuji:

- Memilih story dari daftar atau query Azure Boards yang lebih kompleks.
- Menyimpan template task berdasarkan tipe pekerjaan.
- Dukungan beberapa project atau organisasi.
- Pengemasan menjadi installer atau executable.
- Distribusi ke pengguna lain atau hosting terpusat.
- Metrik penggunaan dan pencatatan audit lanjutan.

## Catatan penjadwalan

Estimasi 15 hari kerja mengasumsikan satu developer dapat bekerja fokus dan keputusan produk cepat diberikan. Bila pengerjaan hanya dilakukan beberapa jam per hari, gunakan estimasi kalender yang lebih panjang. Tanggal mulai dan target rilis dapat ditambahkan setelah ketersediaan developer serta akses sistem dikonfirmasi.
