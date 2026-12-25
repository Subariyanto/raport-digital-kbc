import { MataPelajaran } from "./types";

// Intentionally conservative: no acronym expansion or fuzzy/alias matching.
export const normalizeSubject = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
export function subjectPreparation(names: string[], all: MataPelajaran[], madrasahId: string) {
  const scoped = all.filter(m => m.madrasah_id === madrasahId && (!m.jenjang || m.jenjang === "MA"));
  return names.map(name => {
    const clean = name.trim().replace(/\s+/g, " ");
    const key = normalizeSubject(clean);
    const matches = scoped.filter(m => normalizeSubject(m.nama) === key);
    const repeated = names.filter(n => normalizeSubject(n) === key).length > 1;
    return { name: clean, matches, action: !key || repeated ? "review" as const : matches.length === 1 ? "reuse" as const : matches.length > 1 ? "ambiguous" as const : "create" as const };
  });
}
export function preparationSignature(plan: ReturnType<typeof subjectPreparation>) {
  return JSON.stringify(plan.map(p => ({ name: p.name, action: p.action, ids: p.matches.map(m => m.id).sort() })));
}
