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
