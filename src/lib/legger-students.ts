import type { Kelas, Siswa } from './types';
import type { Legger, LeggerRow, Mapping } from './legger';
const norm = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
export function studentIssues(row: LeggerRow, mapping: Mapping, all: Siswa[]): string[] {
  const local = all.filter(s => s.madrasah_id === mapping.madrasahId);
  const matches = local.filter(s => s.nisn === row.nisn);
  if (!matches.length) return ['NISN belum terdaftar di madrasah ini. Tinjau Siapkan siswa dari Legger; jangan mengambil identitas madrasah lain.'];
  if (matches.length > 1) return ['NISN duplikat di master madrasah ini; perbaiki duplikasi di Data Siswa.'];
  const s = matches[0], issues: string[] = [];
  if (s.kelas_id !== mapping.kelasId) issues.push('Kelas siswa berbeda dari target; periksa Data Siswa dan pilihan kelas. Tidak dipindahkan otomatis.');
  if (norm(s.nama) !== norm(row.nama)) issues.push('Nama berbeda; koreksi sumber atau Data Siswa secara manual.');
  if (s.jenis_kelamin !== row.jk) issues.push('JK berbeda; koreksi sumber atau Data Siswa secara manual.');
  if (row.nis && row.nis !== s.nis) issues.push(s.nis ? 'NIS berbeda; koreksi sumber atau Data Siswa secara manual.' : 'NIS master kosong; lengkapi di Data Siswa setelah verifikasi, lalu ulangi pratinjau.');
  return issues;
}
export function studentPreparation(legger: Legger, mapping: Mapping, all: Siswa[], classes: Kelas[]) {
  const target = classes.find(k => k.id === mapping.kelasId && k.madrasah_id === mapping.madrasahId);
  const errors: string[] = [];
  if (!target || target.jenjang !== 'MA' || target.tahun_pelajaran !== mapping.tahun || target.semester !== mapping.semester || ![1, 2].includes(mapping.semester) || !/^\d{4}\/\d{4}$/.test(mapping.tahun) || +mapping.tahun.slice(5) !== +mapping.tahun.slice(0,4)+1) errors.push('Pilih kelas MA, TA berurutan dan semester yang sesuai sebelum menyiapkan siswa.');
  const local = all.filter(s => s.madrasah_id === mapping.madrasahId);
  const rows = legger.rows.map(row => {
    const matches = local.filter(s => s.nisn === row.nisn);
    const issues = matches.length ? studentIssues(row, mapping, local) : [];
    if (!/^\d{10}$/.test(row.nisn) || !row.nis.trim() || !row.nama.trim() || !['L','P'].includes(row.jk)) issues.push('NIS wajib terisi, NISN 10 digit teks, nama dan JK L/P wajib valid.');
    if (legger.rows.filter(r => r.nisn === row.nisn).length !== 1 || (row.nis && legger.rows.filter(r => r.nis === row.nis).length !== 1)) issues.push('NISN/NIS berulang dalam sumber; koreksi Excel.');
    if (!matches.length && local.some(s => (row.nis && s.nis === row.nis) || norm(s.nama) === norm(row.nama))) issues.push('NIS atau nama sudah ada dengan NISN lain/kosong; verifikasi manual di Data Siswa. Tidak membuat duplikat atau mengisi identitas otomatis.');
    return { row, action: issues.length ? 'blocked' : matches.length ? 'reuse' : 'create', issues };
  });
  // Include only local master fingerprints; foreign records are neither borrowed nor disclosed.
  return { errors, rows, snapshot: JSON.stringify({ mapping, target, local }) };
}
export const studentPreparationSignature = (plan: ReturnType<typeof studentPreparation>) => JSON.stringify(plan);
export function newLeggerStudent(row: LeggerRow, mapping: Mapping, target: Kelas): Siswa {
  const now = new Date().toISOString();
  return { id: crypto.randomUUID(), nis: row.nis, nisn: row.nisn, nama: row.nama, jenis_kelamin: row.jk as 'L'|'P', madrasah_id: mapping.madrasahId, kelas_id: target.id, jenjang: 'MA', fase: target.fase || null, status: 'aktif', created_at: now, updated_at: now,
    tempat_lahir: null, tanggal_lahir: null, agama: null, alamat: null, nama_ayah: null, ttl_ayah: null, agama_ayah: null, kewarganegaraan_ayah: null, pendidikan_ayah: null, pekerjaan_ayah: null, alamat_ayah: null, nama_ibu: null, ttl_ibu: null, agama_ibu: null, kewarganegaraan_ibu: null, pendidikan_ibu: null, pekerjaan_ibu: null, alamat_ibu: null, nama_wali: null, ttl_wali: null, agama_wali: null, kewarganegaraan_wali: null, pendidikan_wali: null, pekerjaan_wali: null, alamat_wali: null, hubungan_wali: null, hp_ortu: null, foto_url: null };
}
