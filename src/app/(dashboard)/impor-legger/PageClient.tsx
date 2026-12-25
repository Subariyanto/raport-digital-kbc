"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { demoStore } from "@/lib/demo-store";
import { Legger, Mapping, ImportPreview, MAX_LEGGER_BYTES, parseLegger } from "@/lib/legger";
import { bindImportOwnership, hasImportOwnership, previewImport, previewSignature, saveImport } from "@/lib/legger-store";

export default function PageClient() {
  const [bound, setBound] = useState(false), [ownerConsent, setOwnerConsent] = useState(false);
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  const [legger, setLegger] = useState<Legger | null>(null), [preview, setPreview] = useState<ImportPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false), [reading, setReading] = useState(false);
  const [mapping, setMapping] = useState<Mapping>({ madrasahId: "", kelasId: "", tahun: "", semester: 0, mapelIds: Array(18).fill("") });
  useEffect(() => { try { setBound(hasImportOwnership()); setMapping(m => ({ ...m, madrasahId: demoStore.getMadrasah().id })); } catch (e) { setError((e as Error).message); } }, []);
  const classes = demoStore.getKelas().filter(k => k.madrasah_id === mapping.madrasahId && k.jenjang === "MA");
  const subjects = demoStore.getMapel().filter(m => m.madrasah_id === mapping.madrasahId && (!m.jenjang || m.jenjang === "MA"));
  function invalidate() { setPreview(null); setConfirmed(false); setMessage(""); setError(""); }
  function change(patch: Partial<Mapping>) { invalidate(); setMapping(m => ({ ...m, ...patch })); }
  async function readFile(file?: File) {
    invalidate(); setLegger(null);
    if (!file) return;
    if (!bound || !hasImportOwnership()) { setError("Ikat akun & madrasah sebelum memilih berkas Excel."); return; }
    setReading(true);
    try {
      if (!/\.xlsx$/i.test(file.name) || file.size > MAX_LEGGER_BYTES) throw new Error("Pilih XLSX maksimal 5 MB.");
      const parsed = parseLegger(await file.arrayBuffer()); setLegger(parsed);
      setMapping(m => ({ ...m, mapelIds: Array(18).fill("") }));
    } catch (e) { setError((e as Error).message); } finally { setReading(false); }
  }
  return <div className="max-w-6xl space-y-5">
    <h1 className="text-2xl font-bold">Impor Excel RDM</h1>
    <p className="text-sm text-gray-600">Masukkan nilai akhir dari Legger RDM Kemenag (MA) berformat Excel (.xlsx). Ini bukan pemulihan backup JSON.</p>
    <section className="border rounded-xl bg-white p-4 space-y-3">
      <h2 className="font-bold">Pilih berkas Excel nilai</h2>
      <label className="block font-semibold">Berkas Legger XLSX <input aria-label="Berkas Legger XLSX" aria-describedby="excel-file-help" type="file" accept=".xlsx" disabled={!bound || reading} className="block mt-2 max-w-full text-sm disabled:opacity-60" onChange={e => { void readFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <p id="excel-file-help" className="text-sm text-gray-600">{bound ? "Pilih berkas .xlsx maksimal 5 MB, lalu isi pemetaan dan periksa pratinjau. Nilai belum disimpan saat berkas dipilih." : "Pemilih berkas belum aktif. Centang konfirmasi kepemilikan data di bawah, lalu klik Ikat akun & madrasah. Jika pengikatan ditolak, periksa akun dan Data Madrasah."}</p>
      {reading && <p>Memeriksa berkas…</p>}
      <Link href="/import-export" className="inline-flex min-h-[44px] items-center rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Backup/Pulihkan JSON</Link>
    </section>
    <section className="bg-amber-50 border border-amber-300 p-4 rounded-xl space-y-2 text-sm">
      <h2 className="font-bold">Panduan & batasan penting</h2>
      <p>Impor nilai akhir saja ke model Nilai yang dibaca Buku Induk. Tidak membuat siswa, komponen formatif/sumatif/proyek, TP, predikat atau deskripsi. Nilai kosong tetap kosong, bukan nol. Jumlah hanya divalidasi, tidak disimpan sebagai mapel.</p>
      <p>Aplikasi ini menyimpan data akademik di localStorage browser, bukan database akun/Supabase. Ikatan akun di bawah adalah pengaman lokal, BUKAN otorisasi server/RLS. Jangan memakai browser bersama untuk madrasah berbeda. Impor tidak mengunggah berkas dan tidak menyinkronkan nilai ke perangkat lain. Cadangkan data terlebih dahulu melalui <Link className="underline" href="/import-export">Backup/Pulihkan JSON</Link>.</p>
      <p>Format: satu sheet XLSX ≤5 MB, ≤2.000 siswa. Metadata baris 2/3, header baris 6/7, A:E No/NIS/NISN/Nama/JK, F:W 18 mapel (termasuk QH/AA/FIK/SKI di bawah PAI), X Jumlah. Semua formula ditolak termasuk total: gunakan salinan Paste Values. NISN harus 10 digit; nol depan dipertahankan dari teks/format Excel, tidak ditebak.</p>
      <p>1. Siapkan master siswa, kelas MA dan 18 mapel. 2. Ikat kepemilikan data browser. 3. Pilih berkas, petakan TA/semester/kelas dan setiap mapel secara eksplisit. 4. Periksa semua identitas, nilai dan konflik, lalu konfirmasi. Tidak ada penimpaan otomatis; satu konflik membatalkan seluruh batch. Impor ulang nilai identik dilewati. Buku Induk existing menampilkan rata-rata per mapel lintas periode, bukan rincian semester.</p>
    </section>
    {error && <p role="alert" className="p-3 bg-red-50 text-red-800 rounded">{error}</p>}
    {message && <p role="status" className="p-3 bg-green-50 text-green-800 rounded">{message}</p>}
    {!bound ? <section className="border rounded-xl bg-white p-4 space-y-3">
      <h2 className="font-bold">Konfirmasi kepemilikan data lokal</h2>
      <p>Nama madrasah akun harus sama dengan Data Madrasah. Ikatan tidak memindahkan atau mengubah nilai existing.</p>
      <label className="block"><input type="checkbox" checked={ownerConsent} onChange={e => setOwnerConsent(e.target.checked)} /> Saya memastikan semua data akademik pada browser ini milik akun dan madrasah saya.</label>
      <button className="btn-primary" disabled={!ownerConsent} onClick={() => { try { bindImportOwnership(); setBound(true); setError(""); } catch (e) { setError((e as Error).message); } }}>Ikat akun & madrasah</button>
    </section> : <>
      <section className="border rounded-xl bg-white p-4 space-y-3">
        {legger && <><h2 className="font-bold">Metadata sumber (tidak otomatis menjadi target)</h2><p>Sheet: {legger.sheet}; {legger.rows.length} siswa.</p>{legger.metadata.map((s, i) => <p key={i}>Baris {i + 2}: {s || "(kosong)"}</p>)}</>}
        <div className="grid sm:grid-cols-3 gap-3">
          <label>Tahun pelajaran<input aria-label="Tahun pelajaran" className="block border rounded p-2 w-full" placeholder="2025/2026" value={mapping.tahun} onChange={e => change({ tahun: e.target.value, kelasId: "" })} /></label>
          <label>Semester<select aria-label="Semester" className="block border rounded p-2 w-full" value={mapping.semester} onChange={e => change({ semester: Number(e.target.value), kelasId: "" })}><option value={0}>Pilih semester</option><option value={1}>1 / Ganjil</option><option value={2}>2 / Genap</option></select></label>
          <label>Kelas MA<select aria-label="Kelas MA" className="block border rounded p-2 w-full" value={mapping.kelasId} onChange={e => change({ kelasId: e.target.value })}><option value="">Pilih kelas</option>{classes.filter(k => k.tahun_pelajaran === mapping.tahun && k.semester === mapping.semester).map(k => <option value={k.id} key={k.id}>{k.nama_rombel}</option>)}</select></label>
        </div>
        {legger && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{legger.headers.map((header, i) => <label className="text-sm" key={i}>{String.fromCharCode(70 + i)} — {header}<select aria-label={`Mapel ${i + 1}`} className="block border rounded p-2 w-full" value={mapping.mapelIds[i]} onChange={e => { const ids = [...mapping.mapelIds]; ids[i] = e.target.value; change({ mapelIds: ids }); }}><option value="">Petakan mapel…</option>{subjects.map(m => <option key={m.id} value={m.id}>{m.nama}</option>)}</select></label>)}</div>}
        <button disabled={!legger || reading} className="btn-primary" onClick={() => { try { invalidate(); setPreview(previewImport(legger!, mapping)); } catch (e) { setError((e as Error).message); } }}>Buat pratinjau</button>
      </section>
      {preview && legger && <section className="border rounded-xl bg-white p-4 space-y-3">
        <h2 className="font-bold">Pratinjau — {mapping.tahun}, semester {mapping.semester}, {classes.find(k => k.id === mapping.kelasId)?.nama_rombel}</h2>
        <p>{preview.students} siswa; {preview.additions.length} nilai baru; {preview.unchanged} identik dilewati; {preview.blanks} kosong; {preview.errors.length} masalah.</p>
        {preview.errors.length > 0 && <div role="alert" className="max-h-60 overflow-auto text-red-700">{preview.errors.map((s, i) => <p key={i}>{s}</p>)}</div>}
        <div className="overflow-auto max-h-96"><table className="text-xs w-full"><thead><tr>{["Baris", "NIS", "NISN", "Nama", "JK", ...legger.headers, "Jumlah"].map((s, i) => <th className="border p-2" key={i}>{s}</th>)}</tr></thead><tbody>{legger.rows.map(r => <tr key={r.row}>{[r.row, r.nis, r.nisn, r.nama, r.jk, ...r.scores, r.jumlah].map((v, i) => <td className="border p-2 whitespace-nowrap" key={i}>{v ?? "—"}</td>)}</tr>)}</tbody></table></div>
        <label className="block"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> Saya telah memeriksa metadata, pemetaan dan seluruh nilai. Simpan nilai baru tanpa menimpa nilai existing.</label>
        <button className="btn-primary" disabled={!confirmed || !!preview.errors.length || !preview.additions.length} onClick={() => { try { const count = saveImport(legger, mapping, previewSignature(preview)); setPreview(null); setConfirmed(false); setMessage(`${count} nilai akhir disimpan di browser ini. Periksa Buku Induk dan cadangkan data.`); } catch (e) { setError((e as Error).message); setPreview(null); setConfirmed(false); } }}>Konfirmasi & simpan nilai</button>
        <Link href="/buku-induk" className="underline block">Buka Buku Induk</Link>
      </section>}
    </>}
  </div>;
}
