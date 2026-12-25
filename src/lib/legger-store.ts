import { studentPreparation, studentPreparationSignature, newLeggerStudent } from "./legger-students";
import { Auth } from "./auth";
import { demoStore, isTrialLockedExternal } from "./demo-store";
import { Legger, Mapping, planLegger } from "./legger";

import { preparationSignature, subjectPreparation } from "./legger-subjects";

// Master preparation is separate from grades and always rechecks ownership + reviewed plan.
export function prepareLeggerSubjects(names: string[], madrasahId: string, expected: string, consent: boolean) {
  if (!consent || !hasImportOwnership() || madrasahId !== demoStore.getMadrasah().id) throw new Error("Konfirmasi dan kepemilikan data diperlukan.");
  if (names.length !== 18) throw new Error("Tinjau 18 nama mapel terlebih dahulu.");
  const all = demoStore.getMapel();
  const plan = subjectPreparation(names, all, madrasahId);
  if (preparationSignature(plan) !== expected) throw new Error("Master mapel berubah. Buka ulang persiapan dan tinjau kembali.");
  if (plan.some(p => p.action === "review")) throw new Error("Nama mapel kosong/berulang. Perbaiki nama atau petakan manual.");
  const now = new Date().toISOString();
  const additions = plan.filter(p => p.action === "create").map(p => ({ id: crypto.randomUUID(), nama: p.name, kelompok: null, jenjang: "MA", madrasah_id: madrasahId, created_at: now, updated_at: now }));
  if (additions.length && !demoStore.setMapel([...all, ...additions])) throw new Error("Penyimpanan master mapel ditolak.");
  const updated = subjectPreparation(names, [...all, ...additions], madrasahId);
  return { created: additions.length, ids: updated.map(p => p.action === "reuse" ? p.matches[0].id : "") };
}

const OWNER_KEY = "rdm_legger_owner_v1";
export function importIdentity() {
  const user = Auth.current();
  if (!user) throw new Error("Login diperlukan.");
  if (isTrialLockedExternal()) throw new Error("Trial berakhir; impor dinonaktifkan.");
  if (user.tier === "full" && user.fullExpiresAt && Date.parse(user.fullExpiresAt) <= Date.now()) throw new Error("Masa aktif akun berakhir.");
  return user;
}
// Only whitespace/case normalization: never fuzzy-match different institutions.
export function normalizeMadrasahName(name?: string | null) {
  return (name || "").trim().replace(/\s+/g, " ").toLowerCase();
}
export function importOwnershipDiagnostics() {
  const user = Auth.current();
  const m = demoStore.getMadrasah();
  return { accountName: user?.msd || "", localName: m.nama || "", admin: user?.role === "admin" };
}
function assertMadrasahName(user: ReturnType<typeof importIdentity>) {
  const m = demoStore.getMadrasah();
  if (!m.id || !normalizeMadrasahName(m.nama) || !normalizeMadrasahName(user.msd) || normalizeMadrasahName(m.nama) !== normalizeMadrasahName(user.msd)) {
    throw new Error("Nama madrasah akun dan Data Madrasah belum sesuai. Lihat perbandingan nama dan langkah koreksi di bagian kepemilikan; pratinjau target dan simpan diblokir. Berkas tetap dapat dibaca tanpa menyimpan.");
  }
}
export function hasImportOwnership(): boolean {
  const user = importIdentity();
  const owner = localStorage.getItem(OWNER_KEY);
  if (!owner) return false;
  const parsed = JSON.parse(owner);
  if (parsed.accountId !== user.id) throw new Error("Data browser telah terikat ke akun lain. Gunakan profil browser terpisah; impor diblokir.");
  if (parsed.madrasahId !== demoStore.getMadrasah().id) throw new Error("Identitas madrasah berubah; impor diblokir.");
  assertMadrasahName(user);
  return true;
}
export function bindImportOwnership() {
  const user = importIdentity();
  if (localStorage.getItem(OWNER_KEY)) { hasImportOwnership(); return; }
  const m = demoStore.getMadrasah();
  assertMadrasahName(user);
  localStorage.setItem(OWNER_KEY, JSON.stringify({ accountId: user.id, madrasahId: m.id, at: new Date().toISOString() }));
}
export function previewImport(legger: Legger, mapping: Mapping) {
  if (!hasImportOwnership() || mapping.madrasahId !== demoStore.getMadrasah().id) throw new Error("Kepemilikan data tidak sesuai.");
  return planLegger(legger, mapping, demoStore.getSiswa(), demoStore.getKelas(), demoStore.getMapel(), demoStore.getNilai());
}
export function saveImport(legger: Legger, mapping: Mapping, expected: string) {
  // Synchronous revalidation + single localStorage write: no stale preview / partial batch.
  const plan = previewImport(legger, mapping);
  if (plan.errors.length) throw new Error("Konflik ditemukan. Tinjau ulang pratinjau; tidak ada nilai disimpan.");
  if (previewSignature(plan) !== expected) throw new Error("Data berubah sejak pratinjau. Buat pratinjau ulang.");
  if (!plan.additions.length) return 0;
  if (!demoStore.setNilai([...demoStore.getNilai(), ...plan.additions])) throw new Error("Penyimpanan ditolak.");
  return plan.additions.length;
}
export function previewSignature(plan: ReturnType<typeof planLegger>) {
  return JSON.stringify({ ...plan, additions: plan.additions.map(n => ({ ...n, created_at: undefined, updated_at: undefined })) });
}

export function previewLeggerStudents(legger: Legger, mapping: Mapping) {
  if (!hasImportOwnership() || mapping.madrasahId !== demoStore.getMadrasah().id) throw new Error("Kepemilikan data tidak sesuai.");
  return studentPreparation(legger, mapping, demoStore.getSiswa(), demoStore.getKelas());
}
export function prepareLeggerStudents(legger: Legger, mapping: Mapping, expected: string, consent: boolean) {
  if (!consent) throw new Error("Konfirmasi target dan persiapan siswa diperlukan.");
  const plan = previewLeggerStudents(legger, mapping);
  if (studentPreparationSignature(plan) !== expected) throw new Error("Master/target berubah; buka ulang persiapan siswa dan tinjau kembali.");
  if (plan.errors.length) throw new Error(plan.errors.join(" "));
  if (plan.rows.some(r => r.action === "blocked")) throw new Error("Identitas bermasalah; perbaiki di Data Siswa atau sumber, lalu tinjau ulang. Tidak ada siswa dibuat.");
  const target = demoStore.getKelas().find(k => k.id === mapping.kelasId)!;
  const additions = plan.rows.filter(r => r.action === "create").map(r => newLeggerStudent(r.row, mapping, target));
  if (additions.length && !demoStore.setSiswa([...demoStore.getSiswa(), ...additions])) throw new Error("Penyimpanan siswa ditolak.");
  return additions.length;
}
