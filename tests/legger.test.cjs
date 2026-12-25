require('./register-ts.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
const file = require('node:path').resolve('src/lib/legger.ts');
const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const mod = new Module(file, module); mod.filename = file; mod.paths = module.paths; mod._compile(compiled, file);
const { parseLegger, planLegger } = mod.exports;
const XLSX = require('xlsx');
function fixture(edit) {
  const rows = [[], ['Madrasah Sintetis'], ['2025/2026', 'Ganjil'], [], [], ['No','NIS','NISN','Nama','JK','PAI', '', '', '', ...Array.from({length:14},(_,i)=>`Mapel ${i+5}`), 'Jumlah'], ['', '', '', '', '', 'QH','AA','FIK','SKI'], [1,'001','0000000001','Siswa Sintetis','L', ...Array(18).fill(80),1440]];
  const ws = XLSX.utils.aoa_to_sheet(rows); if(edit) edit(ws);
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Legger');return XLSX.write(wb,{bookType:'xlsx',type:'array'});
}
const mapping={madrasahId:'m',kelasId:'k',tahun:'2025/2026',semester:1,mapelIds:Array.from({length:18},(_,i)=>'p'+i)};
const students=[{id:'s',nis:'001',nisn:'0000000001',nama:'Siswa Sintetis',jenis_kelamin:'L',kelas_id:'k',madrasah_id:'m'}];
const classes=[{id:'k',jenjang:'MA',tahun_pelajaran:'2025/2026',semester:1,madrasah_id:'m'}];
const subjects=mapping.mapelIds.map(id=>({id,madrasah_id:'m',jenjang:'MA'}));
const plan=(l,m=mapping,s=students,e=[])=>planLegger(l,m,s,classes,subjects,e);
test('metadata, grouped headers and zero-prefixed text identifiers',()=>{const l=parseLegger(fixture());assert.equal(l.rows[0].nisn,'0000000001');assert.equal(l.rows[0].nis,'001');assert.equal(l.headers[0],'PAI / QH');assert.equal(l.headers[1],'AA');assert.equal(l.metadata[0],'Madrasah Sintetis');assert.equal(l.rows[0].scores.length,18)});
test('formatted numeric NISN retains visible zero prefix',()=>{assert.equal(parseLegger(fixture(ws=>{ws.C8={t:'n',v:1,z:'0000000000'}})).rows[0].nisn,'0000000001')});
test('blank is null, zero remains zero',()=>{const l=parseLegger(fixture(ws=>{delete ws.F8;ws.G8.v=0;delete ws.X8}));assert.equal(l.rows[0].scores[0],null);assert.equal(l.rows[0].scores[1],0);assert.equal(plan(l).blanks,1)});
test('formulas rejected even when cached',()=>assert.throws(()=>parseLegger(fixture(ws=>{ws.X8.f='SUM(F8:W8)'})),/Formula/));
test('invalid NISN, scores, totals and oversized file rejected',()=>{assert.throws(()=>parseLegger(fixture(ws=>{ws.C8.v='123'})),/10 digit/);assert.throws(()=>parseLegger(fixture(ws=>{ws.F8.v=101})),/Nilai/);assert.throws(()=>parseLegger(fixture(ws=>{ws.X8.v=1})),/Jumlah/);assert.throws(()=>parseLegger(new ArrayBuffer(6*1024*1024)),/5 MB/)});
test('duplicate NISN rejected',()=>assert.throws(()=>parseLegger(fixture(ws=>{for(let c=0;c<24;c++){const a=XLSX.utils.encode_cell({r:7,c});if(ws[a])ws[XLSX.utils.encode_cell({r:8,c})]={...ws[a]}}ws['!ref']='A1:X9'})),/duplikat/));
test('explicit mapping and account madrasah scoping',()=>{const l=parseLegger(fixture());assert.ok(plan(l,{...mapping,mapelIds:Array(18).fill('p0')}).errors.length);assert.ok(plan(l,mapping,[{...students[0],madrasah_id:'other'}]).errors.length);assert.ok(plan(l,{...mapping,tahun:'2025/2027'}).errors.length);assert.ok(plan(l,mapping,[{...students[0],kelas_id:'other'}]).errors.length)});
test('only final scores, idempotence, and no silent overwrite',()=>{const l=parseLegger(fixture()), first=plan(l);assert.equal(first.errors.length,0);assert.equal(first.additions.length,18);assert.equal(first.additions[0].nilai_formatif,null);assert.equal(first.additions[0].tp_id,null);assert.equal(first.additions[0].predikat,null);const second=plan(l,mapping,students,first.additions);assert.equal(second.additions.length,0);assert.equal(second.unchanged,18);const conflict=plan(l,mapping,students,[{...first.additions[0],nilai_akhir:90}]);assert.equal(conflict.errors.length,1);const component=plan(l,mapping,students,[{...first.additions[0],nilai_formatif:80}]);assert.equal(component.errors.length,1)});
