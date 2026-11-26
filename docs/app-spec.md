# Spesifikasi Aplikasi Generator Task Azure DevOps

## 1. Tujuan

Membuat aplikasi lokal di laptop untuk membantu menganalisis User Story menggunakan GitHub Copilot, lalu menyusun task Azure DevOps yang dapat ditinjau dan disetujui sebelum dibuat.

Aplikasi dijalankan hanya saat dibutuhkan. Aplikasi berjalan di laptop, tetapi memerlukan koneksi internet untuk berkomunikasi dengan GitHub Copilot dan Azure DevOps.

## 2. Pengguna dan kebutuhan

Pengguna dapat:

- Memilih organisasi, project, team, dan sprint.
- Memilih satu atau beberapa User Story dari daftar.
- Melihat detail story dan task yang sudah ada.
- Meminta Copilot menyusun usulan task.
- Mengedit dan menyetujui usulan sebelum task dibuat.
- Melihat hasil pembuatan task dan tautan ke Azure Boards.

## 3. Cakupan MVP

### Termasuk

- Aplikasi web lokal yang dibuka melalui browser.
- Pemilihan project dan sprint.
- Memilih User Story dari daftar yang difilter menurut team dan sprint.
- Pengambilan judul, deskripsi, acceptance criteria, tags, dan child tasks yang sudah ada.
- Analisis story menggunakan GitHub Copilot SDK.
- Preview dan pengeditan usulan task.
- Pembuatan Azure DevOps Task yang terhubung ke User Story.
- Pemilihan sprint untuk task; User Story asal tidak diubah.
- Deteksi task yang sudah ada dan peringatan atas kemungkinan duplikasi.
- Ringkasan berhasil/gagal untuk setiap task.

### Belum termasuk

- Pembuatan task otomatis tanpa persetujuan pengguna.
- Pemrosesan otomatis terjadwal.
- Aplikasi multi-user atau hosting di server.
- Perubahan otomatis pada User Story.
- Estimasi yang dianggap benar tanpa review pengguna.

## 4. Alur pengguna

1. Pengguna menjalankan aplikasi di laptop.
2. Pengguna memilih organisasi, project, team, dan sprint.
3. Pengguna memilih satu atau beberapa User Story dari daftar.
4. Aplikasi mengambil story dan task yang sudah ada dari Azure DevOps.
5. Pengguna memilih **Generate tasks**.
6. Aplikasi mengirim konteks story ke Copilot SDK untuk mendapatkan usulan task.
7. Aplikasi memvalidasi dan menampilkan usulan dalam bentuk yang bisa diedit.
8. Pengguna meninjau usulan, memilih task yang akan dibuat, lalu menekan **Create tasks**.
9. Aplikasi membuat task sebagai child dari User Story dan menetapkan sprint yang dipilih.
10. Aplikasi menampilkan status dan tautan ke work item yang dibuat.

Jika sprint pilihan berbeda dengan sprint pada User Story, aplikasi menampilkan peringatan. Sprint User Story tidak diubah secara otomatis.

## 5. Rekomendasi teknologi

- **Bahasa:** TypeScript
- **Runtime/backend lokal:** Node.js
- **Antarmuka:** web UI sederhana yang diakses lewat browser
- **Analisis AI:** GitHub Copilot SDK
- **Integrasi Azure DevOps:** Azure DevOps REST API
- **Penyimpanan lokal:** preferensi non-rahasia saja; kredensial disimpan dengan aman di Windows Credential Manager

Node.js/TypeScript direkomendasikan karena tersedia Copilot SDK resmi untuk Node.js. Aplikasi hanya menerima koneksi lokal, misalnya dengan bind ke `127.0.0.1`.

## 6. Integrasi dan autentikasi

### GitHub Copilot

- Pengguna dapat login menggunakan Copilot CLI di laptop atau menyimpan GitHub fine-grained PAT.
- Aplikasi menggunakan GitHub Copilot SDK dengan prioritas GitHub PAT tersimpan, lalu kredensial Copilot CLI jika PAT tidak disimpan.
- GitHub PAT disimpan di Windows Credential Manager dan dikelola terpisah dari PAT Azure DevOps.
- Penggunaan mengikuti kuota, paket, dan kebijakan akun atau organisasi pengguna.
- Isi story yang dikirim untuk dianalisis diproses oleh layanan Copilot; aplikasi ini bukan aplikasi AI offline.
- Token dan kredensial Copilot tidak boleh dicatat ke log aplikasi.

### Azure DevOps

- Aplikasi membaca dan membuat work item melalui Azure DevOps REST API.
- Untuk MVP pribadi, PAT dapat digunakan jika diizinkan oleh organisasi.
- PAT disimpan di Windows Credential Manager, bukan di source code, file konfigurasi yang di-commit, atau browser.
- Gunakan izin minimum yang dibutuhkan untuk membaca dan membuat work item.
- Sediakan cara untuk menguji koneksi dan memberi pesan error yang jelas.

## 7. Format usulan task

Copilot diminta menghasilkan data terstruktur untuk setiap task:

- `title`: judul task yang singkat dan spesifik.
- `description`: langkah atau hasil yang diharapkan.
- `taskType`: jenis task, jika digunakan oleh proses tim.
- `estimate`: estimasi opsional; jangan mengarang nilai jika konteks tidak cukup.
- `relatedAcceptanceCriteria`: acceptance criteria yang menjadi dasar task.
- `assumptions`: asumsi atau pertanyaan yang perlu dikonfirmasi.

Aturan analisis:

- Buat task yang dapat dikerjakan dan diverifikasi.
- Hindari task yang terlalu kecil, tumpang tindih, atau berulang.
- Jangan menganggap detail yang tidak ada di story sebagai fakta.
- Tandai informasi yang kurang sebagai asumsi atau pertanyaan.
- Jangan membuat task langsung dari hasil AI; tampilkan preview lebih dulu.

## 8. Pemetaan ke Azure Boards

- Tipe work item yang dibuat: `Task`.
- Hubungkan Task sebagai child dari User Story menggunakan relasi parent/child Azure DevOps.
- Isi `Iteration Path` dengan sprint pilihan pengguna.
- Jangan mengubah `Iteration Path` pada User Story.
- Isi judul dan deskripsi dari usulan yang disetujui.
- Estimasi dan field tambahan hanya diisi jika field tersebut tersedia dan sudah disepakati tim.

Sebelum membuat task, periksa child tasks yang ada. Jika ada task yang mirip atau aplikasi menemukan kemungkinan duplikasi, minta pengguna meninjau sebelum melanjutkan.

## 9. Keamanan dan penanganan data

- Bind server lokal ke `127.0.0.1`, bukan semua interface jaringan.
- Jangan memasukkan token ke source code, URL, log, atau pesan error.
- Jangan menyimpan isi User Story lebih lama dari yang diperlukan.
- Berikan pesan yang jelas jika akses ditolak, ID tidak ditemukan, sprint tidak valid, atau Copilot gagal merespons.
- Minta konfirmasi sebelum membuat task.
- Jangan melakukan perubahan pada Azure DevOps sebelum pengguna menekan tombol konfirmasi.
- Pastikan penggunaan Copilot sesuai aturan organisasi terkait pengiriman data story ke GitHub Copilot.

## 10. Kriteria penerimaan MVP

- Pengguna dapat memilih project dan sprint yang tersedia.
- ID User Story yang valid menampilkan detail story.
- ID yang tidak ditemukan menghasilkan pesan error yang jelas.
- Copilot menghasilkan usulan task dari konteks story.
- Usulan dapat diedit sebelum disimpan.
- Task tidak dibuat sampai pengguna memberi konfirmasi.
- Task yang dibuat terhubung ke User Story yang benar.
- Task menggunakan sprint pilihan tanpa mengubah sprint User Story.
- Aplikasi memberi peringatan atas kemungkinan duplikasi.
- Hasil per task menunjukkan status dan tautan Azure Boards, atau alasan kegagalan.
- Kredensial tidak tersimpan di source code atau log.

## 11. Tahapan pengembangan

1. Buat aplikasi lokal dan halaman koneksi.
2. Implementasikan autentikasi Azure DevOps dan pengambilan daftar project/sprint.
3. Implementasikan pencarian User Story berdasarkan ID.
4. Implementasikan analisis Copilot dan validasi hasil terstruktur.
5. Buat halaman preview/edit usulan task.
6. Implementasikan pembuatan task dan relasi parent/child.
7. Tambahkan pemeriksaan duplikasi, penanganan error, dan ringkasan hasil.
8. Uji menggunakan project atau story yang aman untuk pengujian sebelum digunakan pada pekerjaan sebenarnya.

## 12. Referensi

- [GitHub Copilot SDK](https://docs.github.com/en/copilot/how-tos/copilot-sdk/setup)
- [Autentikasi GitHub Copilot SDK](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/authenticate)
- [Azure DevOps REST API: Work Items](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/)
