import * as XLSX from "xlsx";
import type { Kelas, MataPelajaran, Nilai, Siswa } from "./types";

export const MAX_LEGGER_BYTES = 5 * 1024 * 1024;
export type LeggerRow = { row: number; nis: string; nisn: string; nama: string; jk: string; scores: (number | null)[]; jumlah: number | null };
export type Legger = { sheet: string; metadata: string[]; headers: string[]; rows: LeggerRow[] };
const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
export function parseLegger(data: ArrayBuffer, sheetName?: string): Legger {
  if (!data.byteLength || data.byteLength > MAX_LEGGER_BYTES) throw new Error("Berkas harus berisi XLSX, maksimal 5 MB.");
  const bytes = new Uint8Array(data);
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error("Hanya format XLSX (bukan XLS/CSV) didukung.");
  // Inspect ZIP central directory before decompression (compressed XLSX may expand enormously).
  const view = new DataView(data);
  let eocd = -1;
  for (let p = bytes.length - 22; p >= Math.max(0, bytes.length - 65557); p--) {
    if (view.getUint32(p, true) === 0x06054b50) { eocd = p; break; }
  }
  if (eocd < 0) throw new Error("Arsip XLSX tidak valid.");
  const entries = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true), expanded = 0;
  if (entries > 256 || !entries) throw new Error("Jumlah entri arsip XLSX tidak aman.");
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50 || (view.getUint16(offset + 8, true) & 1)) throw new Error("Arsip XLSX rusak/terenkripsi tidak didukung.");
    expanded += view.getUint32(offset + 24, true);
    if (expanded > 24 * 1024 * 1024) throw new Error("Ukuran XLSX setelah ekstraksi melebihi 24 MB.");
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  const wb = XLSX.read(data, { type: "array", cellFormula: true, cellText: true, cellNF: true, sheetRows: 2010 });
  if (wb.SheetNames.length !== 1 && !sheetName) throw new Error("Gunakan berkas dengan satu lembar Legger saja.");
  const name = sheetName || wb.SheetNames[0];
  const ws = wb.Sheets[name];
  if (!ws || !ws["!ref"]) throw new Error("Lembar Legger kosong.");
  const range = XLSX.utils.decode_range(String(ws["!fullref"] || ws["!ref"]));
  if (range.e.r > 2007 || range.e.c > 50) throw new Error("Batas 2.000 siswa / 51 kolom terlampaui.");
  for (const key of Object.keys(ws)) {
    if (key.startsWith("!")) continue;
    const c = ws[key];
    if (c.f || c.F) throw new Error(`Formula ditolak pada ${key}. Ekspor ulang sebagai nilai saja (Paste Values).`);
    if (c.t === "e") throw new Error(`Sel error pada ${key}.`);
  }
  const text = (r: number, c: number) => {
    const cell = ws[XLSX.utils.encode_cell({ r, c })];
    return cell ? String(cell.t === "s" ? cell.v ?? "" : cell.w ?? cell.v ?? "").trim() : "";
  };
  const id = (r: number, c: number) => {
    const cell = ws[XLSX.utils.encode_cell({ r, c })];
    const s = text(r, c);
    if (cell?.t === "n" && (!Number.isSafeInteger(cell.v) || /[eE.+-]/.test(s))) throw new Error(`Identitas tidak aman pada baris ${r + 1}; gunakan format Teks.`);
    return s;
  };
  const score = (r: number, c: number, max = 100): number | null => {
    const s = text(r, c);
    if (!s || s === "-") return null;
    const cell = ws[XLSX.utils.encode_cell({ r, c })];
    const value = cell?.t === "n" ? cell.v : /^\d+(?:[.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")) : NaN;
    if (!Number.isFinite(value) || value < 0 || value > max) throw new Error(`Nilai tidak valid pada ${XLSX.utils.encode_cell({ r, c })}.`);
    return value;
  };
  const header = (c: number) => [text(5, c), text(6, c)].filter(Boolean).join(" / ");
  const expected = ["no", "nis", "nisn", "nama", "jk"];
  expected.forEach((h, c) => {
    const v = norm(header(c));
    if (!(h === "nama" ? v.includes("nama") : h === "jk" ? /jk|lp|jeniskelamin/.test(v) : h === "no" ? /^(no|nomor)/.test(v) : v === h || v === h + h)) throw new Error(`Header ${XLSX.utils.encode_col(c)} harus ${h.toUpperCase()} (baris 6/7).`);
  });
  const headers = Array.from({ length: 18 }, (_, i) => header(i + 5));
  if (headers.some(h => !h) || !norm(header(23)).includes("jumlah")) throw new Error("Harus ada 18 mapel F:W dan Jumlah di X pada header baris 6/7.");
  const rows: LeggerRow[] = [];
  const seen = new Set<string>();
  for (let r = 7; r <= range.e.r; r++) {
    if (!Array.from({ length: 24 }, (_, c) => text(r, c)).some(Boolean)) continue;
    // Recognized trailing summary is not a student record.
    if (!text(r, 2) && /^(jumlah|rata.?rata|tertinggi|terendah)/i.test(text(r, 0) || text(r, 3))) continue;
    const nisn = id(r, 2), nama = text(r, 3), jk = text(r, 4).toUpperCase();
    if (!/^\d{10}$/.test(nisn)) throw new Error(`NISN baris ${r + 1} harus 10 digit. Nol depan tidak ditebak; perbaiki sebagai Teks.`);
    if (seen.has(nisn)) throw new Error(`NISN duplikat pada baris ${r + 1}.`);
    if (!nama || !["L", "P"].includes(jk)) throw new Error(`Nama / JK baris ${r + 1} tidak valid (L/P).`);
    seen.add(nisn);
    const scores = headers.map((_, i) => score(r, i + 5));
    const jumlah = score(r, 23, 1800);
    if (jumlah !== null && scores.every(v => v !== null) && Math.abs(scores.reduce<number>((a, v) => a + (v ?? 0), 0) - jumlah) > 0.1) throw new Error(`Jumlah tidak sesuai pada baris ${r + 1}.`);
    rows.push({ row: r + 1, nis: id(r, 1), nisn, nama, jk, scores, jumlah });
  }
  if (!rows.length || rows.length > 2000) throw new Error("Legger harus berisi 1–2.000 siswa.");
  return { sheet: name, metadata: [1, 2].map(r => Array.from({ length: 24 }, (_, c) => text(r, c)).filter(Boolean).join(" | ")), headers, rows };
}

export type Mapping = { madrasahId: string; kelasId: string; tahun: string; semester: number; mapelIds: string[] };
export type ImportPreview = { additions: Nilai[]; errors: string[]; unchanged: number; blanks: number; students: number };
export function planLegger(legger: Legger, mapping: Mapping, siswa: Siswa[], kelas: Kelas[], mapel: MataPelajaran[], existing: Nilai[]): ImportPreview {
  const errors: string[] = [], additions: Nilai[] = [];
  let unchanged = 0, blanks = 0;
  const target = kelas.find(k => k.id === mapping.kelasId && k.madrasah_id === mapping.madrasahId);
  if (!/^\d{4}\/\d{4}$/.test(mapping.tahun) || Number(mapping.tahun.slice(5)) !== Number(mapping.tahun.slice(0, 4)) + 1) errors.push("Tahun pelajaran harus berurutan, contoh 2025/2026.");
  if (![1, 2].includes(mapping.semester) || !target || target.jenjang !== "MA" || target.tahun_pelajaran !== mapping.tahun || target.semester !== mapping.semester) errors.push("Kelas MA harus sesuai tahun pelajaran dan semester pilihan.");
  if (mapping.mapelIds.length !== 18 || new Set(mapping.mapelIds).size !== 18 || mapping.mapelIds.some(id => !mapel.some(m => m.id === id && m.madrasah_id === mapping.madrasahId && (!m.jenjang || m.jenjang === "MA")))) errors.push("Petakan 18 mapel berbeda milik madrasah (MA). Tidak boleh kosong/duplikat.");
  if (errors.length) return { additions, errors, unchanged, blanks, students: legger.rows.length };
  for (const row of legger.rows) {
    const matches = siswa.filter(s => s.madrasah_id === mapping.madrasahId && s.nisn === row.nisn);
    const student = matches[0];
    if (matches.length !== 1 || student.kelas_id !== mapping.kelasId || norm(student.nama) !== norm(row.nama) || student.jenis_kelamin !== row.jk || (row.nis && row.nis !== student.nis)) {
      errors.push(`Baris ${row.row}: NISN tidak unik/cocok dengan identitas dan kelas siswa madrasah ini.`); continue;
    }
    row.scores.forEach((value, i) => {
      if (value === null) { blanks++; return; }
      const found = existing.filter(n => n.siswa_id === student.id && n.mapel_id === mapping.mapelIds[i] && n.semester === mapping.semester && n.tahun_pelajaran === mapping.tahun);
      if (found.length) {
        const n = found[0];
        if (found.length === 1 && n.kelas_id === mapping.kelasId && n.tp_id === null && n.nilai_formatif === null && n.nilai_sumatif === null && n.nilai_proyek === null && n.nilai_akhir === value) unchanged++;
        else errors.push(`Baris ${row.row}, ${legger.headers[i]}: konflik nilai existing; tidak ditimpa.`);
        return;
      }
      const now = new Date().toISOString();
      additions.push({ id: `legger:${encodeURIComponent(mapping.madrasahId)}:${student.id}:${mapping.mapelIds[i]}:${mapping.tahun}:${mapping.semester}`, siswa_id: student.id, mapel_id: mapping.mapelIds[i], kelas_id: mapping.kelasId, tp_id: null, semester: mapping.semester, tahun_pelajaran: mapping.tahun, nilai_formatif: null, nilai_sumatif: null, nilai_proyek: null, nilai_akhir: value, predikat: null, catatan_formatif: null, created_at: now, updated_at: now });
    });
  }
  return { additions, errors, unchanged, blanks, students: legger.rows.length };
}
