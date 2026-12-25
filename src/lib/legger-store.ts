import { Auth } from "./auth";
import { demoStore, isTrialLockedExternal } from "./demo-store";
import { Legger, Mapping, planLegger } from "./legger";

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
