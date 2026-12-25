# Implementasi Impor Legger RDM — Raport Digital KBC

Target: `Subariyanto/raport-digital-kbc`, Next 14 static export, Pages branch `gh-pages`.

- Parser, mapping, preview and conflict policy: `src/lib/legger.ts`.
- Account-local ownership guard, revalidation and single-batch save: `src/lib/legger-store.ts`.
- UI and in-page guide: `/impor-legger`.
- Unit tests: `node --test tests/legger.test.cjs` (only generated synthetic workbook).
- Browser test: serve exported `out` on `127.0.0.1:4179`, resolving `/raport-digital-kbc/*` to export root with `.html` fallback; run `PLAYWRIGHT_CORE=/path/to/playwright-core node tests/legger-browser.cjs`. It creates isolated contexts with synthetic identity; external requests are aborted. It checks preview is read-only, explicit confirmation, final scores, repeated imports, Buku Induk and different-account block.

## Security and existing runtime constraints

Academic data currently lives in global `rdm_*` localStorage. Authentication server RPC is not academic persistence. This feature does not claim server-enforced multi-tenancy: local ownership binding requires account madrasah name to match Data Madrasah, then blocks a different account or changed madrasah id. Binding legacy global storage requires explicit user ownership confirmation. Separate browser profiles and routine backups remain required. Browser DevTools/local file manipulation is outside this guard's trust model. No remote student records are created or changed.

Final values use existing `Nilai` with null TP, null components, null description/predicate; no fabricated assessment inputs. Buku Induk already consumes `nilai_akhir` and averages across periods. Its existing view is unchanged. Existing Input Nilai can recalculate totals from components; do not use that component editor for Legger final values.

XLSX is capped at 5 MB compressed, 24 MB declared ZIP expansion, 256 ZIP entries, 2,000 students. Encrypted/invalid archives, formulas, error cells, inconsistent totals, invalid identifiers and out-of-range marks fail closed. Missing numeric NISN leading zeros are never guessed. One sheet required. All 18 subject mappings must be unique and explicit.

All student rows must match unique NISN in the account-bound madrasah and chosen class; NIS/name/JK are cross-checked. No student creation or name-based guessing. Every conflict blocks the complete batch. Identical existing final-only rows are skipped. Storage failures are surfaced; no partial per-row writes.

## Kejelasan menu Excel vs backup JSON (25 Desember 2026)

- Menu **Impor Excel RDM** (`/impor-legger`, kelompok Penilaian) khusus nilai akhir Legger XLSX. Pemilih berkas terlihat sebelum pengikatan tetapi nonaktif sampai persetujuan dan pemeriksaan kepemilikan berhasil. Guard preview/simpan tetap berlaku.
- Menu **Backup/Pulihkan JSON** (`/import-export`, kelompok Sistem) mencadangkan data lokal yang didukung dan memulihkan JSON aplikasi, bukan impor Excel. Pemulihan memperlihatkan konfirmasi penimpaan dan peringatan bahwa kepemilikan akun/madrasah tidak diperiksa. Ini tidak mengubah model penyimpanan atau menjadikannya multi-tenant aman.
- Tidak ditemukan route/alias `/import-legger`; URL yang digunakan aplikasi adalah `/impor-legger`.
- Cek browser publik sebelum perubahan: dua kartu JSON tampil; heading y=32 dan scrollY=0 sesudah navigasi lewat sidebar maupun tautan halaman. Gejala halaman kosong tidak terulang, jadi tidak ditambahkan perubahan scroll global/spekulatif.
- Uji menu desktop/mobile: `PLAYWRIGHT_CORE=/path/to/playwright-core node tests/menu-browser.cjs`; gunakan `QA_BASE=https://subariyanto.github.io/raport-digital-kbc` untuk smoke publik. Seluruh konteks baru dengan identitas sintetis; request lintas origin diblokir. Menguji heading ketika navigasi dari posisi tergulir, guard pemilih Excel, unduh JSON, dan pembatalan konfirmasi restore tanpa menulis nilai.

## Pilihan mapel kosong — persiapan master terkonfirmasi

Penyebab terverifikasi pada kode: `defaultMapel` dan `defaultKelas` kosong; pilihan hanya mengambil ID madrasah aktif dan jenjang MA (mapel tanpa jenjang tetap didukung). Data Madrasah menyimpan dengan `{...m, ...form}` sehingga pengeditan biasa tidak mengganti ID. Kelas baru di halaman master awalnya MI; kelas juga harus sesuai TA/semester persis. Master milik sekolah lain atau jenjang lain sengaja tidak menjadi opsi. Tidak ada bukti dari data privat pengguna bahwa ID mereka berubah, sehingga tidak dilakukan migrasi/takeover.

Halaman kini menampilkan diagnostik jumlah master/filter, panduan kelas TA/semester, dan tombol **Siapkan mapel dari header Legger** setelah kepemilikan valid. Preview menampilkan 18 nama yang bisa ditinjau/dikoreksi beserta aksi baru/reuse/ambigu. Konfirmasi eksplisit diperlukan sebelum satu batch append master MA pada madrasah aktif. Tidak membuat kelas/siswa/nilai; tidak mengubah existing. Model MataPelajaran tidak punya kode terpisah: header singkatan dipertahankan sebagai nama tanpa menebak alias. Pencocokan hanya nama persis dengan normalisasi kapital/spasi. Ambigu tidak dibuat atau dipetakan otomatis; opsi bernama sama menampilkan ID untuk review manual. Rencana usang dan perubahan kepemilikan ditolak; pengulangan tidak membuat duplikat.

Uji: `node --test tests/legger*.test.cjs` (16 kasus); `PLAYWRIGHT_CORE=/path/to/playwright-core CHROMIUM_PATH=/path/to/chrome BASE_URL=http://127.0.0.1:4187/raport-digital-kbc node tests/legger-subjects-browser.cjs`. Browser memakai profil baru dan seluruh data sintetis; request lintas origin diblokir. Menguji dropdown sebenarnya 18 opsi valid dari master kosong/foreign+MI excluded, tidak ada penulisan sebelum konfirmasi, repeat tanpa duplikat, mobile 390/desktop 1365 tanpa overflow, kelas kosong, serta read-before-bind/import/Buku Induk/idempotensi/kepemilikan existing. Build task-only pada salinan HEAD berhasil. Deployment memakai salinan terisolasi dengan snapshot dirty UI yang sudah terpasang pada deployment sebelumnya (lihat commit gh-pages 135744e), agar perbaikan ini tidak meregresikan UI live; file dirty asli tetap utuh dan tidak dimasukkan ke commit sumber task.

Ditemukan juga akar tambahan pada master manual: pembuatan mapel/kelas memakai ID konstanta sekolah default, bukan ID Data Madrasah aktif. Create baru kini memakai `demoStore.getMadrasah().id`; existing tetap tidak dipindahkan. Default form master masih MI sehingga pengguna harus memilih MA. Ini memperbaiki alur tautan Data Kelas/Mata Pelajaran untuk profil ber-ID nondefault tanpa melonggarkan filter impor.

## Siswa belum cocok — diagnostik dan persiapan eksplisit

Penyebab yang pasti di kode lama: seluruh kasus NISN tidak ada/duplikat, kelas berbeda, nama/JK/NIS berbeda disatukan menjadi satu pesan generik. Screenshot 20 masalah tidak membuktikan kasus mana yang terjadi pada browser pengguna; data privat tidak diakses/dipindahkan untuk diagnosis. Kini setiap baris menjelaskan penyebab spesifik, termasuk NIS master kosong, dengan tautan Data Siswa dan instruksi koreksi manual. Match tetap unik NISN madrasah aktif + kelas + identitas; tidak dilonggarkan.

Setelah membaca berkas, mengikat kepemilikan dan memilih kelas MA/TA/semester, klik **Siapkan siswa dari Legger**. Tabel menampilkan semua identitas sumber dan rencana baru/existing/terblokir, target lengkap, metadata sumber (bukan target otomatis), serta persetujuan eksplisit. Hanya NISN yang belum ada di madrasah aktif dapat dibuat; nama/NIS yang sudah ada dengan NISN berbeda/kosong diblokir agar tidak menduplikasi kandidat existing. NIS wajib, NISN 10 digit, nama dan JK L/P valid. Biodata tidak tersedia tetap null, bukan tanggal/alamat karangan. Identitas dari sekolah lain tidak dicari, diungkap atau disalin. Existing tidak ditimpa/dipindahkan; NIS kosong existing hanya boleh dilengkapi manual setelah verifikasi. Duplikasi/ambiguitas/satu konflik memblokir batch. Penyimpanan master manual Data Siswa baru juga kini memakai ID madrasah aktif (sebelumnya konstanta sekolah default).

Kepemilikan, target dan snapshot master lokal diperiksa lagi tepat saat konfirmasi. Append satu batch, tidak ada partial write per siswa. Preview nilai/persetujuan lama dihapus setelah persiapan dan perubahan pemetaan/berkas; wajib buat preview nilai lagi. Pengulangan memakai existing tanpa duplikasi. Nilai tetap butuh preview valid, kepemilikan dan konfirmasi terpisah.

Uji tambahan: `node --test tests/legger*.test.cjs` (21 kasus); `tests/legger-students-browser.cjs` memakai workbook 20 siswa sintetis, master siswa/mapel kosong, 20 missing spesifik, no-write-before-consent, pembuatan 20, NISN nol depan, null biodata, invalidasi preview, repeat tanpa duplikat, 360 nilai akhir, repeat nilai, Buku Induk, dan guard akun lain. Unit memeriksa foreign tanpa disclosure, duplikasi, kelas/identitas/NIS kosong, benturan kandidat, consent/ownership, snapshot usang dan syarat target. Semua identitas uji fiktif. Build terisolasi mempertahankan snapshot dirty UI yang sudah live pada deployment sebelumnya; file dirty asli dicadangkan di `/tmp/kbc-students-backup/` dan tidak di-commit. `tsc --noEmit` repo masih melaporkan masalah existing Presensi.status dan dirty panduan-pdf; tidak ada error pada file task. Konfigurasi existing build memang melewati typecheck/lint; keberhasilan build tidak diklaim sebagai typecheck bersih seluruh repo.
