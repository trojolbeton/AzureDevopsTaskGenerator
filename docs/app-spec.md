# Spesifikasi Aplikasi Generator Task Azure DevOps

## 1. Tujuan

Membuat aplikasi lokal di laptop untuk membaca User Story dari Azure DevOps, menyusun usulan task dengan GitHub Copilot, dan meninjau hasil sebelum digunakan.

Aplikasi dijalankan hanya saat dibutuhkan. Aplikasi berjalan di laptop, tetapi memerlukan koneksi internet untuk berkomunikasi dengan GitHub Copilot dan Azure DevOps.

## 2. Pengguna dan kebutuhan

Pengguna dapat:

- Mengatur koneksi Azure DevOps dan autentikasi GitHub Copilot pada satu card Konfigurasi dengan tab terpisah.
- Memilih project, team, dan sprint.
- Memilih satu atau beberapa User Story dari daftar.
- Melihat detail story dan child task yang sudah ada dalam accordion.
- Meminta Copilot menyusun usulan task sesuai bahasa, peran, jumlah task, dan anggaran jam yang dipilih.
- Melihat ringkasan jumlah task dan estimasi jam secara total maupun per story, serta membuka/menutup detail tiap task.
- Meninjau usulan dan mem-post tiap task sebagai child dari User Story terkait di Azure DevOps.

## 3. Cakupan MVP

### Termasuk

- Aplikasi web lokal yang dibuka melalui browser.
- Pengaturan koneksi Azure DevOps dan Copilot dalam card Konfigurasi bertab.
- Pemilihan project, team, dan sprint.
- Memilih User Story dari daftar yang difilter menurut team dan sprint.
- Pengambilan judul, deskripsi, acceptance criteria, tags, story points, iteration path, dan child tasks yang sudah ada.
- Analisis story menggunakan GitHub Copilot SDK.
- Pemilihan bahasa usulan (Indonesia atau Inggris) dan satu peran (developer FE, developer BE, developer full-stack, atau tester).
- Dua opsi rencana:
  - Jumlah task dan jam per task yang sama untuk setiap story.
  - Total jam sprint dan maksimum task per story, dengan pembagian berdasarkan Story Points.
- Preview task dalam accordion, pemisah antar-task, ringkasan jumlah task dan estimasi jam total/per story, serta indikator progress saat Copilot bekerja.
- Tombol post pada tiap task, status proses, pencegahan duplikasi berdasarkan judul child task, dan status berhasil yang dinonaktifkan.
- Validasi struktur dan jumlah task hasil Copilot serta satu percobaan perbaikan bila respons tidak sesuai.
- Tampilan dan pengujian UI dengan data simulasi; pengujian otomatis Azure DevOps/Copilot menggunakan mock.

### Belum termasuk

- Pemrosesan otomatis terjadwal.
- Aplikasi multi-user atau hosting di server.
- Pembuatan atau perubahan work item di Azure DevOps, termasuk membuat Task sebagai child.
- Edit, pilih, dan persetujuan task individual sebelum pembuatan.
- Deteksi duplikasi otomatis atau ringkasan hasil pembuatan work item.
- Perubahan otomatis pada User Story.

## 4. Alur pengguna

1. Pengguna menjalankan aplikasi di laptop.
2. Pada card **Konfigurasi**, pengguna mengatur koneksi Azure DevOps dan autentikasi Copilot melalui tab masing-masing.
3. Pengguna memilih project, team, dan sprint, lalu memilih satu atau beberapa User Story.
4. Aplikasi mengambil detail story, Story Points, dan child task yang sudah ada dari Azure DevOps.
5. Pengguna memilih bahasa, peran, dan salah satu metode pembagian jumlah task/jam.
6. Pengguna menekan **Buat usulan task dengan Copilot**. Indikator progress tampil selama permintaan berjalan.
7. Aplikasi mengirim konteks story dan rencana task ke Copilot SDK. Hasil divalidasi; jika format atau jumlah task tidak sesuai, aplikasi meminta perbaikan satu kali.
8. Aplikasi menampilkan usulan dengan ringkasan total dan per story. Detail setiap story dan task dapat dibuka atau ditutup.
9. Pengguna meninjau usulan dan menekan **Post ke Azure** pada task yang ingin dibuat. Task dibuat sebagai child dari User Story terkait dan memakai Iteration Path User Story tersebut; tombol menampilkan status dan nonaktif setelah berhasil atau jika task berjudul sama sudah ada.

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
- Jika PAT Copilot tidak disimpan, runtime dapat menggunakan autentikasi GitHub CLI/Copilot CLI yang tersedia.
- Tombol **Cek koneksi GitHub Copilot** menguji PAT yang diinput/tersimpan atau login Copilot CLI tanpa menyimpan token atau mengirim User Story.
- Penggunaan mengikuti kuota, paket, dan kebijakan akun atau organisasi pengguna.
- Isi story yang dikirim untuk dianalisis diproses oleh layanan Copilot; aplikasi ini bukan aplikasi AI offline.
- Token dan kredensial Copilot tidak boleh dicatat ke log aplikasi.

### Azure DevOps

- Aplikasi membaca dan membuat Task melalui Azure DevOps REST API. Task hanya dibuat setelah pengguna menekan tombol **Post ke Azure** pada task yang ditinjau.
- Untuk MVP pribadi, PAT dapat digunakan jika diizinkan oleh organisasi.
- PAT disimpan di Windows Credential Manager, bukan di source code, file konfigurasi yang di-commit, atau browser.
- PAT harus memiliki izin baca dan izin work item write (`vso.work_write`) yang diperlukan untuk membuat Task.
- Koneksi diuji saat PAT diberikan dan error ditampilkan dengan pesan yang jelas.

## 7. Format usulan task

Copilot diminta menghasilkan data terstruktur untuk setiap task:

- `title`: judul task yang singkat dan spesifik.
- `description`: langkah atau hasil yang diharapkan.
- `taskType`: jenis task, jika digunakan oleh proses tim.
- `estimate`: estimasi opsional; jangan mengarang nilai jika konteks tidak cukup.
- `relatedAcceptanceCriteria`: acceptance criteria yang menjadi dasar task.
- `assumptions`: asumsi atau pertanyaan yang perlu dikonfirmasi.

Pilihan generasi dan estimasi:

- Bahasa judul, deskripsi, jenis task, dan asumsi mengikuti pilihan Indonesia atau Inggris. Acceptance criteria yang dirujuk tetap disalin sesuai sumber.
- Pilihan peran tunggal adalah developer FE, developer BE, developer full-stack, atau tester.
- Untuk tiap story pada peran developer FE, BE, atau full-stack, satu task dari jumlah yang direncanakan menjadi task **Support testing** untuk mendampingi tester, menangani feedback pengujian dalam lingkup story, dan membantu verifikasi ulang. Task ini tidak menambah jumlah task rencana. Peran tester tidak mendapat task support khusus developer.
- Mode per-story menghasilkan jumlah task yang sama pada setiap story, masing-masing dengan jam yang sama sesuai input.
- Mode sprint menentukan jumlah task per story dengan `max(1, round((bobot story / bobot terbesar) * maksimum task per story))`. Story Points kosong atau nol menggunakan bobot 1.
- Pada mode sprint, setiap task memperoleh estimasi 8, 4, atau 2 jam. Total setiap story harus dapat dibentuk dari kombinasi estimasi tersebut dan dialokasikan secara proporsional terhadap bobot Story Points. Request ditolak jika total ganjil atau total jam tidak berada dalam batas minimum/maximum story.
- Nilai estimasi dari Copilot tidak menjadi sumber estimasi final; aplikasi mengisinya dari rencana jam di atas.

Aturan analisis:

- Buat task yang dapat dikerjakan dan diverifikasi.
- Hindari task yang terlalu kecil, tumpang tindih, atau berulang.
- Jangan menganggap detail yang tidak ada di story sebagai fakta.
- Tandai informasi yang kurang sebagai asumsi atau pertanyaan.
- Jangan membuat task langsung dari hasil AI; tampilkan preview lebih dulu.

## 8. Pembuatan work item Azure Boards

- Tipe work item yang dibuat adalah `Task`.
- Hubungkan Task sebagai child dari User Story menggunakan relasi parent/child Azure DevOps.
- Isi `Area Path` dan `Iteration Path` dari User Story yang dituju.
- Jangan mengubah `Iteration Path` pada User Story.
- Isi `Assigned To` dengan identitas Azure DevOps pemilik PAT yang tersimpan.
- Isi judul, deskripsi, dan estimasi (jika tersedia) dari usulan.
- Server memverifikasi bahwa parent yang dikirim memang User Story dan mengambil Area Path serta Iteration Path-nya dari Azure DevOps.
- Jika Area Path atau identitas akun pemilik PAT tidak dapat dipastikan, pembuatan dibatalkan agar Azure DevOps tidak menggunakan nilai default yang salah.
- Deskripsi di-escape sebelum dikirim sebagai HTML; route pembuatan memverifikasi origin lokal.
- Sebelum membuat, periksa child task pada story tersebut. Judul yang sama (tanpa membedakan kapitalisasi/spasi tepi) mengembalikan task yang sudah ada, bukan membuat duplikat.
- Setiap task memiliki tombol **Post ke Azure**. Saat request berlangsung, tombol menampilkan animasi dan nonaktif sementara; setelah berhasil atau task yang sama sudah ada, tombol tetap nonaktif. Jika gagal, error ditampilkan dan tombol dapat dicoba kembali.
- Endpoint `POST /api/tasks` hanya dipanggil dari origin aplikasi lokal.

## 9. Keamanan dan penanganan data

- Bind server lokal ke `127.0.0.1`, bukan semua interface jaringan.
- Jangan memasukkan token ke source code, URL, log, atau pesan error.
- Kredensial disimpan di Windows Credential Manager. Data runtime Copilot dijalankan di direktori sementara aplikasi dan dibersihkan setelah operasi; hasil usulan hanya berada di UI selama halaman aktif.
- Berikan pesan yang jelas jika akses ditolak, ID tidak ditemukan, sprint tidak valid, atau Copilot gagal merespons.
- Pembuatan task mengubah Azure DevOps, sehingga tombol post hanya digunakan setelah pengguna meninjau task terkait.
- Pastikan penggunaan Copilot sesuai aturan organisasi terkait pengiriman data story ke GitHub Copilot.

## 10. Kriteria penerimaan

### Sudah diimplementasikan

- Pengguna dapat memilih project, team, sprint, dan beberapa User Story.
- Detail story, Story Points, dan child tasks ditampilkan.
- Pengguna dapat memilih bahasa, peran, dan aturan jumlah task/jam; aturan divalidasi.
- Hasil Copilot diperiksa terhadap story terpilih dan jumlah task yang direncanakan; format salah memicu satu percobaan perbaikan.
- UI menampilkan accordion story/task, pemisah task, ringkasan jumlah dan jam total/per story, serta progress animasi.
- Pengguna dapat mem-post task satu per satu sebagai child dari User Story yang benar; Area Path dan Iteration Path task mengikuti story, sementara Assigned To memakai akun Azure DevOps pemilik PAT.
- Task dengan judul yang sama pada story yang sama tidak dibuat ulang; tombol menampilkan status berhasil/duplikat, dan gagal dapat dicoba kembali.
- UI dan perhitungan diuji menggunakan data simulasi; koneksi Azure DevOps live masih perlu divalidasi pada organisasi target.
- Kredensial tidak tersimpan di source code atau log.

### Belum diimplementasikan

- Usulan dapat diedit dan dipilih satu per satu.
- Tautan work item langsung pada hasil post.
- Validasi end-to-end live di organisasi Azure DevOps target.

## 11. Tahapan pengembangan

1. [x] Buat aplikasi lokal, card Konfigurasi bertab, dan koneksi aman.
2. [x] Implementasikan autentikasi Copilot dan pengambilan daftar project/team/sprint Azure DevOps.
3. [x] Implementasikan pemilihan User Story, pembacaan detail, Story Points, dan child task.
4. [x] Implementasikan analisis Copilot, opsi bahasa/peran/alokasi, validasi, serta progress dan ringkasan UI.
5. [ ] Tambahkan edit/pemilihan task sebelum posting.
6. [x] Implementasikan pembuatan task dan relasi parent/child di Azure DevOps.
7. [x] Tambahkan pemeriksaan duplikasi dan status hasil per task.
8. [ ] Validasi end-to-end pada project aman di organisasi target.

## 12. Referensi

- [GitHub Copilot SDK](https://docs.github.com/en/copilot/how-tos/copilot-sdk/setup)
- [Autentikasi GitHub Copilot SDK](https://docs.github.com/en/copilot/how-tos/copilot-sdk/auth/authenticate)
- [Azure DevOps REST API: Work Items](https://learn.microsoft.com/en-us/rest/api/azure/devops/wit/)
