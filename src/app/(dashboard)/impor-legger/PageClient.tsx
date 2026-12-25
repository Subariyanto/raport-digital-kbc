"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { demoStore } from "@/lib/demo-store";
import { Legger, Mapping, ImportPreview, MAX_LEGGER_BYTES, parseLegger } from "@/lib/legger";
import { bindImportOwnership, hasImportOwnership, importOwnershipDiagnostics, previewImport, previewSignature, saveImport, prepareLeggerSubjects, previewLeggerStudents, prepareLeggerStudents } from "@/lib/legger-store";

import { preparationSignature, subjectPreparation } from "@/lib/legger-subjects";

import { studentPreparationSignature } from "@/lib/legger-students";

export default function PageClient() {
  const [bound, setBound] = useState(false), [ownerConsent, setOwnerConsent] = useState(false);
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  const [legger, setLegger] = useState<Legger | null>(null), [preview, setPreview] = useState<ImportPreview | null>(null);
  const [prepareNames, setPrepareNames] = useState<string[] | null>(null), [prepareConsent, setPrepareConsent] = useState(false);
  const [studentPlan, setStudentPlan] = useState<ReturnType<typeof previewLeggerStudents> | null>(null), [studentConsent, setStudentConsent] = useState(false);
  const [masterVersion, setMasterVersion] = useState(0);
  const [confirmed, setConfirmed] = useState(false), [reading, setReading] = useState(false);
  const [mapping, setMapping] = useState<Mapping>({ madrasahId: "", kelasId: "", tahun: "", semester: 0, mapelIds: Array(18).fill("") });
  const [identity, setIdentity] = useState<ReturnType<typeof importOwnershipDiagnostics> | null>(null);
  useEffect(() => {
    try {
      setIdentity(importOwnershipDiagnostics());
      setMapping(m => ({ ...m, madrasahId: demoStore.getMadrasah().id }));
      setBound(hasImportOwnership());
    } catch (e) { setError((e as Error).message); }
  }, []);
  const classes = demoStore.getKelas().filter(k => k.madrasah_id === mapping.madrasahId && k.jenjang === "MA");
  const allSubjects = demoStore.getMapel();
  const subjects = allSubjects.filter(m => m.madrasah_id === mapping.madrasahId && (!m.jenjang || m.jenjang === "MA"));
  const targetClasses = classes.filter(k => k.tahun_pelajaran === mapping.tahun && k.semester === mapping.semester);
  const preparation = prepareNames ? subjectPreparation(prepareNames, allSubjects, mapping.madrasahId) : [];
  function invalidate() { setStudentPlan(null); setStudentConsent(false); setPreview(null); setConfirmed(false); setMessage(""); setError(""); }
  function change(patch: Partial<Mapping>) { invalidate(); setMapping(m => ({ ...m, ...patch })); }
  async function readFile(file?: File) {
    invalidate(); setLegger(null); setPrepareNames(null); setPrepareConsent(false);
    if (!file) return;
    setReading(true);
    try {
      if (!/\.xlsx$/i.test(file.name) || file.size > MAX_LEGGER_BYTES) throw new Error("Pilih XLSX maksimal 5 MB.");
      const parsed = parseLegger(await file.arrayBuffer()); setLegger(parsed);
      setMapping(m => ({ ...m, mapelIds: Array(18).fill("") }));
    } catch (e) { setError((e as Error).message); } finally { setReading(false); }
  }
  return <div className="w-full min-w-0 max-w-6xl space-y-5">
    <h1 className="text-2xl font-bold">Impor Excel RDM</h1>
    <p className="text-sm text-gray-600">Masukkan nilai akhir dari Legger RDM Kemenag (MA) berformat Excel (.xlsx). Ini bukan pemulihan backup JSON.</p>
    <section className="border rounded-xl bg-white p-4 space-y-3">
      <h2 className="font-bold">Pilih berkas Excel nilai</h2>
      <label className="block font-semibold">Berkas Legger XLSX <input aria-label="Berkas Legger XLSX" aria-describedby="excel-file-help" type="file" accept=".xlsx" disabled={reading} className="block mt-2 w-full min-w-0 max-w-full text-sm disabled:opacity-60" onChange={e => { void readFile(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <p id="excel-file-help" className="text-sm text-gray-600">Pilih .xlsx maksimal 5 MB untuk dibaca lokal, tanpa ikatan akun. Membaca berkas belum menyimpan nilai atau mengubah identitas. Ikatan kepemilikan tetap wajib sebelum pratinjau target dan simpan.</p>
      {reading && <p>Memeriksa berkas…</p>}
    </section>
    <section className="bg-amber-50 border border-amber-300 p-4 rounded-xl space-y-2 text-sm">
      <h2 className="font-bold">Panduan & batasan penting</h2>
      <p>Impor nilai akhir saja ke model Nilai yang dibaca Buku Induk. Persiapan siswa baru tersedia terpisah dengan tinjauan dan persetujuan; impor nilai tidak membuat komponen formatif/sumatif/proyek, TP, predikat atau deskripsi. Nilai kosong tetap kosong, bukan nol. Jumlah hanya divalidasi, tidak disimpan sebagai mapel.</p>
      <p>Aplikasi ini menyimpan data akademik di localStorage browser, bukan database akun/Supabase. Ikatan akun di bawah adalah pengaman lokal, BUKAN otorisasi server/RLS. Jangan memakai browser bersama untuk madrasah berbeda. Impor tidak mengunggah berkas dan tidak menyinkronkan nilai ke perangkat lain.</p>
      <p>Format: satu sheet XLSX ≤5 MB, ≤2.000 siswa. Metadata baris 2/3, header baris 6/7, A:E No/NIS/NISN/Nama/JK, F:W 18 mapel (termasuk QH/AA/FIK/SKI di bawah PAI), X Jumlah. Semua formula ditolak termasuk total: gunakan salinan Paste Values. NISN harus 10 digit; nol depan dipertahankan dari teks/format Excel, tidak ditebak.</p>
      <p>1. Siapkan kelas MA; siswa yang belum terdaftar dan mapel dapat disiapkan dari header setelah ditinjau dan dikonfirmasi. 2. Pilih berkas dan periksa hasil baca lokal. 3. Ikat kepemilikan data browser, lalu petakan TA/semester/kelas dan setiap mapel secara eksplisit. 4. Periksa semua identitas, nilai dan konflik, lalu konfirmasi. Tidak ada penimpaan otomatis; satu konflik membatalkan seluruh batch. Impor ulang nilai identik dilewati. Buku Induk existing menampilkan rata-rata per mapel lintas periode, bukan rincian semester.</p>
    </section>
    {error && <p role="alert" className="p-3 bg-red-50 text-red-800 rounded">{error}</p>}
    {message && <p role="status" className="p-3 bg-green-50 text-green-800 rounded">{message}</p>}
    {legger && <section aria-label="Hasil baca lokal" className="border border-blue-200 rounded-xl bg-blue-50 p-4 space-y-2 break-words">
      <h2 className="font-bold">Hasil baca lokal — belum disimpan</h2>
      <h3 className="font-semibold">Metadata sumber (tidak otomatis menjadi target)</h3>
      <p>Sheet: {legger.sheet}; {legger.rows.length} siswa; {legger.headers.length} kolom mapel.</p>
      {legger.metadata.map((s, i) => <p key={i}>Baris {i + 2}: {s || "(kosong)"}</p>)}
      <details><summary className="cursor-pointer py-2 font-semibold">Lihat data sumber yang terbaca (bukan pratinjau target)</summary>
        <div className="overflow-auto max-h-80"><table className="text-xs w-full"><thead><tr>{["Baris", "NIS", "NISN", "Nama", "JK", ...legger.headers, "Jumlah"].map((s, i) => <th className="border p-2" key={i}>{s}</th>)}</tr></thead><tbody>{legger.rows.map(r => <tr key={r.row}>{[r.row, r.nis, r.nisn, r.nama, r.jk, ...r.scores, r.jumlah].map((v, i) => <td className="border p-2 whitespace-nowrap" key={i}>{v ?? "—"}</td>)}</tr>)}</tbody></table></div>
      </details>
    </section>}
    <section aria-label="Kepemilikan data lokal" className="border rounded-xl bg-white p-4 space-y-3 break-words">
      <h2 className="font-bold">{bound ? "Kepemilikan data lokal terikat" : "Konfirmasi kepemilikan data lokal"}</h2>
      {identity && <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="font-semibold">Madrasah pada akun (msd)</dt><dd className="whitespace-pre-wrap">{identity.accountName || "(belum diisi pada akun)"}</dd></div>
        <div><dt className="font-semibold">Data Madrasah di browser ini</dt><dd className="whitespace-pre-wrap">{identity.localName || "(belum diisi / data awal kosong)"}</dd></div>
      </dl>}
      <p className="text-sm">Nama harus sama; perbedaan huruf besar/kecil dan spasi berlebih diabaikan, bukan perbedaan nama. Ikatan tidak memindahkan atau mengubah nilai existing.</p>
      <p className="text-sm">Jika data lokal salah dan Anda berwenang mengoreksinya, buka <Link className="underline text-blue-700" href="/madrasah">Data Madrasah</Link>, koreksi lalu simpan dan kembali ke sini. Jangan mengganti nama agar cocok bila datanya milik madrasah lain; gunakan profil browser terpisah dan akun yang benar.</p>
      <p className="text-sm">Jika nama pada akun kosong atau salah, minta admin/pengelola akun yang berwenang memperbaiki identitas akun, lalu login ulang. Akun admin lokal bawaan dapat belum memiliki msd; peran admin tidak otomatis membuktikan kepemilikan madrasah. Data Madrasah awal juga dapat kosong. Halaman ini tidak mengubah akun, identitas atau nilai secara otomatis.</p>
      {!bound && <>
        <label className="block"><input type="checkbox" checked={ownerConsent} onChange={e => setOwnerConsent(e.target.checked)} /> Saya memastikan semua data akademik pada browser ini milik akun dan madrasah saya.</label>
        <button className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed" disabled={!ownerConsent} onClick={() => { try { bindImportOwnership(); setBound(true); setError(""); } catch (e) { setError((e as Error).message); } }}>Ikat akun & madrasah</button>
      </>}
    </section>
    {bound ? <>
      <section className="border rounded-xl bg-white p-4 space-y-3">
        <h2 className="font-bold">Pemetaan target penyimpanan (pilih secara eksplisit)</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <label>Tahun pelajaran<input aria-label="Tahun pelajaran" className="block border rounded p-2 w-full" placeholder="2025/2026" value={mapping.tahun} onChange={e => change({ tahun: e.target.value, kelasId: "" })} /></label>
          <label>Semester<select aria-label="Semester" className="block border rounded p-2 w-full" value={mapping.semester} onChange={e => change({ semester: Number(e.target.value), kelasId: "" })}><option value={0}>Pilih semester</option><option value={1}>1 / Ganjil</option><option value={2}>2 / Genap</option></select></label>
          <label>Kelas MA<select aria-label="Kelas MA" className="block border rounded p-2 w-full" value={mapping.kelasId} onChange={e => change({ kelasId: e.target.value })}><option value="">Pilih kelas</option>{targetClasses.map(k => <option value={k.id} key={k.id}>{k.nama_rombel}</option>)}</select></label>
        </div>
        <div className="rounded-lg bg-slate-50 border p-3 text-sm space-y-2" aria-label="Diagnostik master target" data-master-version={masterVersion}>
          <p>Master mapel: {allSubjects.length} total di browser; {subjects.length} tersedia untuk madrasah ini / MA; {allSubjects.filter(m => m.madrasah_id !== mapping.madrasahId).length} milik madrasah lain tidak ditampilkan; {allSubjects.filter(m => m.madrasah_id === mapping.madrasahId && m.jenjang && m.jenjang !== "MA").length} jenjang lain tidak ditampilkan.</p>
          {!subjects.length && <p className="font-semibold">Pilihan mapel kosong karena belum ada master yang sesuai. Baca berkas, lalu siapkan mapel dari header di bawah, atau buka <Link className="underline text-blue-700" href="/mata-pelajaran">Mata Pelajaran</Link>.</p>}
          <p>Kelas MA madrasah ini: {classes.length}; sesuai TA dan semester pilihan: {targetClasses.length}.</p>
          {!targetClasses.length && <p>Pilih TA/semester persis seperti master kelas. Jika belum ada, buka <Link className="underline text-blue-700" href="/kelas">Data Kelas</Link>, buat kelas berjenjang MA dengan TA/semester yang sama, lalu kembali / muat ulang halaman ini. Periksa <Link className="underline text-blue-700" href="/siswa">Data Siswa</Link> agar siswa sudah terdaftar pada kelas tersebut. Persiapan siswa hanya membuat identitas baru setelah ditinjau; siswa existing tidak dipindahkan.</p>}
          <p>Jika data terlihat ada tetapi terhitung sebagai madrasah/jenjang lain, jangan ubah ID atau mengambil data tersebut. Periksa Data Madrasah dan cadangan dengan pengelola. Halaman ini tidak memigrasikan kepemilikan.</p>
        </div>
        {legger && <div className="border rounded-lg p-3 space-y-3">
          <button type="button" className="min-h-[44px] rounded-lg border border-blue-700 px-3 py-2 text-blue-800 font-semibold" onClick={() => { setPrepareNames([...legger.headers]); setPrepareConsent(false); invalidate(); }}>Siapkan mapel dari header Legger</button>
          <p className="text-sm">Tidak menebak kepanjangan/alias seperti QH. Nama yang sama persis (abaikan kapital/spasi) digunakan ulang hanya jika unik. Mapel ambigu harus dipilih manual. Tidak mengubah nilai, kelas atau siswa.</p>
          {prepareNames && <div className="space-y-3" aria-label="Tinjau persiapan mapel">
            <h3 className="font-bold">Tinjau nama master MA sebelum menyimpan</h3>
            <p className="text-sm">Target: {identity?.localName} (ID: {mapping.madrasahId}), jenjang MA. Master tidak memiliki kolom kode terpisah: singkatan pada header dipertahankan sebagai nama, bukan ditebak. Ubah nama di bawah hanya setelah memeriksa maknanya. Perubahan nama menghapus persetujuan.</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{preparation.map((p, i) => <label className="text-sm min-w-0" key={i}>{String.fromCharCode(70 + i)} — sumber: {legger.headers[i]}<input aria-label={`Nama master ${i + 1}`} className="block border rounded p-2 w-full" value={prepareNames[i]} onChange={e => { const next = [...prepareNames]; next[i] = e.target.value; setPrepareNames(next); setPrepareConsent(false); }} /><span>{p.action === "create" ? "Buat baru (MA)" : p.action === "reuse" ? `Gunakan existing: ${p.matches[0].nama} (${p.matches[0].id})` : p.action === "ambiguous" ? `${p.matches.length} existing cocok — tidak dibuat, pilih manual di pemetaan` : "Nama kosong/berulang — perbaiki dahulu"}</span></label>)}</div>
            <p>{preparation.filter(p => p.action === "create").length} baru; {preparation.filter(p => p.action === "reuse").length} digunakan ulang; {preparation.filter(p => p.action === "ambiguous").length} ambigu.</p>
            <label className="block text-sm"><input type="checkbox" checked={prepareConsent} onChange={e => setPrepareConsent(e.target.checked)} /> Saya telah meninjau nama dan target madrasah; setujui pembuatan mapel MA baru yang tercantum dan pemetaan unik, tanpa mengubah data existing.</label>
            <button type="button" className="min-h-[44px] rounded-lg bg-blue-700 px-4 py-2 text-white font-semibold disabled:bg-gray-200 disabled:text-gray-500" disabled={!prepareConsent || preparation.some(p => p.action === "review")} onClick={() => { try { const result = prepareLeggerSubjects(prepareNames, mapping.madrasahId, preparationSignature(preparation), prepareConsent); invalidate(); setMapping(m => ({ ...m, mapelIds: result.ids })); setPrepareNames(null); setPrepareConsent(false); setMasterVersion(v => v + 1); setMessage(`${result.created} mapel MA dibuat; ${result.ids.filter(Boolean).length} pemetaan unik terisi. Tinjau semua pemetaan; yang ambigu tetap harus dipilih manual. Belum ada nilai disimpan.`); } catch (e) { setError((e as Error).message); setPrepareConsent(false); setMasterVersion(v => v + 1); } }}>Konfirmasi persiapan mapel</button>
          </div>}
        </div>}
        {legger && <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">{legger.headers.map((header, i) => <label className="text-sm" key={i}>{String.fromCharCode(70 + i)} — {header}<select aria-label={`Mapel ${i + 1}`} className="block border rounded p-2 w-full" value={mapping.mapelIds[i]} onChange={e => { const ids = [...mapping.mapelIds]; ids[i] = e.target.value; change({ mapelIds: ids }); }}><option value="">Petakan mapel…</option>{subjects.map(m => <option key={m.id} value={m.id}>{m.nama}{subjects.filter(s => s.nama.trim().replace(/\s+/g, " ").toLowerCase() === m.nama.trim().replace(/\s+/g, " ").toLowerCase()).length > 1 ? ` — ID ${m.id}` : ""}</option>)}</select></label>)}</div>}
        {legger && <div className="border rounded-lg p-3 space-y-3">
          <button type="button" className="min-h-[44px] rounded-lg border border-blue-700 px-3 py-2 text-blue-800 font-semibold" onClick={() => { try { invalidate(); setStudentPlan(previewLeggerStudents(legger, mapping)); } catch (e) { setError((e as Error).message); } }}>Siapkan siswa dari Legger</button>
          <p className="text-sm">Hanya membuat siswa yang NISN-nya belum terdaftar di madrasah ini. NIS, nama, NISN dan JK disalin dari sumber setelah tinjauan. Tanggal lahir, alamat dan biodata yang tidak tersedia tetap kosong; lengkapi kemudian. Identitas existing tidak ditimpa, siswa tidak dipindahkan, duplikasi diblokir.</p>
          {studentPlan && <div aria-label="Tinjau persiapan siswa" className="space-y-3">
            <h3 className="font-bold">Tinjau siswa dan target sebelum membuat master</h3>
            <p>Target: {identity?.localName} / {classes.find(k => k.id === mapping.kelasId)?.nama_rombel || "(pilih kelas MA)"} / {mapping.tahun} / semester {mapping.semester}. Sumber: {legger.metadata.join(" | ")}. Metadata sekolah sumber tidak otomatis dipercaya atau dijadikan target. Jika berbeda, pastikan berkas memang boleh digunakan untuk target ini sebelum menyetujui.</p>
            <p>{studentPlan.rows.filter(r => r.action === "create").length} siswa baru; {studentPlan.rows.filter(r => r.action === "reuse").length} cocok existing; {studentPlan.rows.filter(r => r.action === "blocked").length} terblokir.</p>
            {studentPlan.errors.map((e,i) => <p className="text-red-700" key={i}>{e}</p>)}
            <div className="overflow-auto max-h-80"><table className="text-xs w-full"><thead><tr>{["Baris", "NIS", "NISN", "Nama", "JK", "Rencana / masalah"].map(h => <th className="border p-2" key={h}>{h}</th>)}</tr></thead><tbody>{studentPlan.rows.map(r => <tr key={r.row.row}>{[r.row.row, r.row.nis, r.row.nisn, r.row.nama, r.row.jk, r.action === "create" ? "Buat baru" : r.action === "reuse" ? "Gunakan existing (tanpa perubahan)" : r.issues.join(" ")].map((v,i) => <td className="border p-2" key={i}>{v}</td>)}</tr>)}</tbody></table></div>
            <p className="text-sm">Identitas berbeda, NIS kosong pada master, kelas berbeda atau ambigu harus diverifikasi dan dikoreksi manual melalui <Link href="/siswa" className="underline text-blue-700">Data Siswa</Link> atau Excel. Tidak mengisi NIS existing otomatis. Satu masalah memblokir seluruh persiapan.</p>
            <label className="block text-sm"><input type="checkbox" checked={studentConsent} onChange={e => setStudentConsent(e.target.checked)} /> Saya telah meninjau seluruh siswa, metadata sumber dan target madrasah, kelas, TA serta semester; setujui hanya pembuatan siswa baru tanpa mengubah existing.</label>
            <button type="button" className="min-h-[44px] rounded-lg bg-blue-700 px-4 py-2 text-white font-semibold disabled:bg-gray-200 disabled:text-gray-500" disabled={!studentConsent || !!studentPlan.errors.length || studentPlan.rows.some(r => r.action === "blocked")} onClick={() => { try { const count = prepareLeggerStudents(legger, mapping, studentPreparationSignature(studentPlan), studentConsent); invalidate(); setMasterVersion(v => v + 1); setMessage(`${count} siswa baru dibuat. Belum ada nilai disimpan. Buat pratinjau nilai ulang dan konfirmasi setelah memeriksa semuanya.`); } catch (e) { setError((e as Error).message); setStudentPlan(null); setStudentConsent(false); setPreview(null); setConfirmed(false); } }}>Konfirmasi persiapan siswa</button>
          </div>}
        </div>}
        <button disabled={!legger || reading} className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed" onClick={() => { try { invalidate(); setPreview(previewImport(legger!, mapping)); } catch (e) { setError((e as Error).message); } }}>Buat pratinjau</button>
      </section>
      {preview && legger && <section className="border rounded-xl bg-white p-4 space-y-3">
        <h2 className="font-bold">Pratinjau — {mapping.tahun}, semester {mapping.semester}, {classes.find(k => k.id === mapping.kelasId)?.nama_rombel}</h2>
        <p>{preview.students} siswa; {preview.additions.length} nilai baru; {preview.unchanged} identik dilewati; {preview.blanks} kosong; {preview.errors.length} masalah.</p>
        {preview.errors.length > 0 && <p className="text-sm">NISN belum terdaftar: tinjau Siapkan siswa dari Legger. Perbedaan identitas/kelas atau duplikasi: verifikasi <Link href="/siswa" className="underline text-blue-700">Data Siswa</Link> atau koreksi Excel, lalu buat pratinjau ulang. Tidak ada guard yang dilewati.</p>}
        {preview.errors.length > 0 && <div role="alert" className="max-h-60 overflow-auto text-red-700">{preview.errors.map((s, i) => <p key={i}>{s}</p>)}</div>}
        <div className="overflow-auto max-h-96"><table className="text-xs w-full"><thead><tr>{["Baris", "NIS", "NISN", "Nama", "JK", ...legger.headers, "Jumlah"].map((s, i) => <th className="border p-2" key={i}>{s}</th>)}</tr></thead><tbody>{legger.rows.map(r => <tr key={r.row}>{[r.row, r.nis, r.nisn, r.nama, r.jk, ...r.scores, r.jumlah].map((v, i) => <td className="border p-2 whitespace-nowrap" key={i}>{v ?? "—"}</td>)}</tr>)}</tbody></table></div>
        <label className="block"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /> Saya telah memeriksa metadata, pemetaan dan seluruh nilai. Simpan nilai baru tanpa menimpa nilai existing.</label>
        <button className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:bg-gray-200 disabled:text-gray-500 disabled:cursor-not-allowed" disabled={!confirmed || !!preview.errors.length || !preview.additions.length} onClick={() => { try { const count = saveImport(legger, mapping, previewSignature(preview)); setPreview(null); setConfirmed(false); setMessage(`${count} nilai akhir disimpan di browser ini. Periksa Buku Induk dan cadangkan data.`); } catch (e) { setError((e as Error).message); setPreview(null); setConfirmed(false); } }}>Konfirmasi & simpan nilai</button>
        <Link href="/buku-induk" className="underline block">Buka Buku Induk</Link>
      </section>}
    </> : <p className="text-sm text-gray-600">Pemetaan, pratinjau target dan simpan tersedia setelah ikatan kepemilikan valid. Hasil baca sumber tetap tersedia di atas.</p>}
  </div>;
}
