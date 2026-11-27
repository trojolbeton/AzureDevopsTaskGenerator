# Timeline Pengerjaan Aplikasi Generator Task Azure DevOps

## Ringkasan

Estimasi awal pengerjaan MVP adalah **15 hari kerja (sekitar 3 minggu)** untuk satu developer yang dapat fokus mengerjakan aplikasi, ditambah **buffer 2 hari kerja** untuk risiko akses dan integrasi. Tabel berikut adalah rencana awal; checklist di bawah mencatat implementasi aktual per **27 November 2026**.

Timeline ini dihitung relatif dari hari mulai (H1), bukan tanggal kalender tertentu. Estimasi dapat berubah setelah akses dan integrasi diuji.

## Asumsi

- Cakupan mengikuti [spesifikasi aplikasi](./app-spec.md).
- Aplikasi digunakan oleh satu pengguna di satu laptop Windows.
- Pengguna memiliki akses ke project Azure DevOps dan Copilot CLI.
- Organisasi mengizinkan penggunaan Copilot untuk menganalisis konten User Story.
- MVP menggunakan aplikasi lokal berbasis TypeScript/Node.js.
- Pengeditan usulan masih merupakan pekerjaan lanjutan; posting Task tersedia melalui tombol per task.

## Jadwal

| Periode | Fokus | Pekerjaan utama | Hasil yang direncanakan | Status aktual |
|---|---|---|---|---|
| H1 | Persiapan dan validasi akses | Konfirmasi alur kerja, cek akses Azure DevOps, uji login Copilot CLI dan SDK | Risiko akses teridentifikasi; field mapping awal | Sebagian; koneksi organisasi target tetap perlu divalidasi |
| H2-H3 | Kerangka aplikasi lokal | UI, backend, konfigurasi, bind ke `127.0.0.1`, penanganan error | Aplikasi dapat dijalankan lokal | Diimplementasikan |
| H4-H6 | Integrasi Azure DevOps untuk membaca data | Ambil project/team/sprint, filter User Story, baca story dan child tasks | Data story dan sprint tampil | Diimplementasikan; API diuji dengan mock, live check perlu dikonfirmasi |
| H7-H8 | Integrasi Copilot | SDK, output terstruktur, validasi, opsi bahasa/peran/alokasi | Usulan task sesuai story | Diimplementasikan; akun/kebijakan organisasi menentukan uji live |
| H9-H10 | UI preview dan review | Konfigurasi bertab, accordion, ringkasan, progress, pemilihan opsi generasi | Usulan dapat ditinjau | Preview dan ringkasan diimplementasikan; edit/pilih task belum tersedia |
| H11-H13 | Pembuatan task di Azure Boards | Task sebagai child, iteration path, duplikasi, kegagalan per task | Task yang ditinjau dapat dibuat satu per satu | Implementasi dan tes mock tersedia; live check belum dilakukan |
| H14-H15 | Pengujian dan panduan penggunaan | Unit/mock tests, validasi UI, pengujian live, panduan | MVP siap dicoba | Pengujian mock/UI tersedia; end-to-end live belum dikonfirmasi |
| H16-H17 (buffer) | Buffer risiko | Permission, autentikasi, field Azure DevOps, revisi hasil uji | Risiko integrasi ditangani | Belum dimulai |

## Checklist progres (per 27 November 2026)

### H1 — Persiapan dan validasi akses

- [x] Konfirmasi alur kerja baca story dan buat usulan sebelum review.
- [ ] Validasi akses live Azure DevOps dan kebijakan Copilot pada organisasi target.
- [x] Uji startup runtime Copilot dan deteksi login CLI secara lokal.
- [ ] Sepakati mapping field Azure Task untuk fase pembuatan work item.

### H2-H3 — Kerangka aplikasi lokal

- [x] Buat struktur project TypeScript/Node.js.
- [x] Buat UI dasar aplikasi.
- [x] Buat backend lokal dengan endpoint health.
- [x] Tambahkan konfigurasi development dan panduan menjalankan aplikasi.
- [x] Bind server ke `127.0.0.1`.
- [x] Tambahkan penanganan error dasar.
- [x] Build, type-check, dan smoke test aplikasi berhasil.
- [x] Gabungkan koneksi Azure DevOps dan Copilot pada card Konfigurasi dengan tab.

### H4-H6 — Integrasi Azure DevOps untuk membaca data

- [ ] Validasi autentikasi dengan organisasi Azure DevOps sebenarnya.
- [x] Implementasikan pengambilan project, team, dan sprint.
- [x] Tambahkan pencarian pada pilihan team dan sprint.
- [x] Implementasikan pencarian User Story berdasarkan ID.
- [x] Tampilkan User Story dalam dropdown multi-select, difilter berdasarkan Area Path team dan sprint terpilih.
- [x] Baca judul, deskripsi, acceptance criteria, tags, iteration path, dan child tasks.
- [x] Baca Story Points untuk pembagian jam mode sprint.
- [x] Uji klien REST API dengan respons tiruan, termasuk penolakan PAT.

Catatan: API baca telah diimplementasikan; uji live pada organisasi target perlu dilakukan terpisah.

### H7-H8 — Integrasi Copilot

- [x] Hubungkan Copilot SDK menggunakan login Copilot CLI atau GitHub fine-grained PAT tersimpan.
- [x] Susun instruksi analisis serta format output terstruktur untuk task per story.
- [x] Validasi story ID, struktur, jumlah task, dan detail respons.
- [x] Minta Copilot memperbaiki respons satu kali jika tidak valid.
- [x] Tambahkan pilihan bahasa (Indonesia/Inggris) dan peran (FE/BE/full-stack/tester).
- [x] Sertakan satu task Support testing per story untuk peran developer sebagai bagian dari jumlah task yang direncanakan.
- [x] Tambahkan mode jumlah task/jam per story dan mode total jam sprint berbobot Story Points.

Catatan: SDK berjalan tanpa tools; Copilot hanya membuat usulan. Implementasi tidak membuat perubahan Azure DevOps.

### H9-H10 — UI preview dan review

- [x] Tampilkan detail story dan usulan task; detail story/task dapat di-expand dan di-collapse.
- [x] Tambahkan garis pemisah antar-task dan ringkasan jumlah task/jam total serta per story.
- [x] Tambahkan animasi progress ketika Copilot membuat usulan.
- [ ] Izinkan pengguna mengedit dan memilih task.
- [ ] Tampilkan deteksi duplikasi atau peringatan berdasarkan child task.

### H11-H13 — Pembuatan task di Azure Boards

- [x] Buat Task sebagai child dari User Story yang dipilih.
- [x] Isi Area Path dan Iteration Path task dari User Story tanpa mengubah User Story.
- [x] Resolve akun pemilik PAT Azure DevOps dan set sebagai Assigned To.
- [x] Cegah duplikasi berdasarkan judul child task pada story yang sama.
- [x] Tampilkan status, animasi proses, dan aktifkan kembali tombol saat gagal.
- [ ] Validasi posting dengan PAT berizin tulis pada project Azure DevOps target.

Catatan: operasi create-task menggunakan Azure DevOps REST API; pengujian yang tersedia menggunakan mock, bukan posting live.

### H14-H15 — Pengujian dan panduan penggunaan

- [x] Uji perhitungan, validasi Copilot, dan Azure client dengan respons tiruan.
- [x] Smoke test UI untuk tab, accordion, ringkasan, progress, serta alur opsi memakai data simulasi.
- [ ] Uji alur end-to-end dengan akun Copilot dan organisasi Azure DevOps target.
- [ ] Validasi error dan koneksi live.
- [ ] Tinjau keamanan kredensial.
- [x] Sediakan panduan menjalankan aplikasi dan alur fitur yang sudah tersedia.
- [x] Lengkapi panduan alur create-task.

### H16-H17 — Buffer risiko

- [ ] Tangani risiko permission, autentikasi, field Azure DevOps, atau revisi hasil uji.

## Milestone dan kriteria selesai

### Milestone 1 — Kerangka lokal siap (akhir H3)

- [x] Aplikasi dapat dijalankan di laptop dan server hanya menerima koneksi lokal.
- [ ] Akses live Azure DevOps dan kebijakan Copilot target dikonfirmasi.

### Milestone 2 — Story dan usulan task tersedia (akhir H8)

- [x] Aplikasi membaca project, team, sprint, User Story, Story Points, dan child tasks.
- [x] Copilot menghasilkan usulan terstruktur; input dan output divalidasi.
- [x] Kegagalan output tidak valid dapat memicu satu percobaan perbaikan.

### Milestone 3 — Preview usulan tersedia (sebagian)

- [x] Pengguna dapat melihat usulan, ringkasan, dan detail task.
- [ ] Pengguna dapat mengedit/memilih task dan mengonfirmasi pembuatan.
- [x] Task dapat dibuat dan ditautkan melalui tombol per task; edit/pilih usulan belum tersedia.

### Milestone 4 — MVP siap diuji (belum tercapai)

- [x] Build, unit/mock tests, dan UI smoke test tersedia.
- [x] Kredensial tidak disimpan di source code.
- [x] Panduan penggunaan untuk fitur tersedia saat ini.
- [ ] End-to-end live dan create-task beserta tautan work item tersedia.

## Dependensi dan risiko

| Risiko/dependensi | Dampak | Mitigasi |
|---|---|---|
| Pengguna belum memiliki izin Azure DevOps untuk membaca atau membuat work item | Integrasi atau posting tertunda | Pastikan PAT memiliki izin baca dan work item write; validasi izin tulis pada project target |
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
