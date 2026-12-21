import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import Papa from 'papaparse'
import {readFileData,exportRecords} from './public/import-data.js'
import {prepare} from './public/analytics.js'
const X=createRequire(import.meta.url)('@e965/xlsx')
const header=['ULI','Date Started (mm-dd-yyyy)','Training Status','Type of Scholarships','Training Results']
for(const bookType of ['xls','xlsx','xlsm'])test('Import '+bookType+' with formatted identifiers, dates and hidden worksheets',()=>{
  const book=X.utils.book_new()
  const sheet=X.utils.aoa_to_sheet([['Training records'],header,[12,46023,'Scholar','PESFA','Completed']])
  sheet.A3.z='00000'
  sheet.B3.z='dd-mmm-yy'
  X.utils.book_append_sheet(book,sheet,'Roster')
  X.utils.book_append_sheet(book,sheet,'Hidden')
  X.utils.book_append_sheet(book,sheet,'Second')
  X.utils.book_set_sheet_visibility(book,1,1)
  const result=readFileData('test.'+bookType,X.write(book,{type:'array',bookType}),X)
  assert.deepEqual(result.map(s=>s.name),['Roster','Second'])
  const [row]=prepare(result[0].rows)
  assert.equal(row.uli,'00012')
  assert.equal(row.start,'2026-01-01')
  assert.equal(row.program,'PESFA')
  assert.ok(row.enrolled&&row.graduated)
})
test('CSV preserves quoted fields, IDs, blank cells and UTF-8',()=>{
  const [data]=readFileData('TEST.CSV',Buffer.from('\ufeffULI,Course,Sex\r\n0004,"Caf\u00e9, NC II",\r\n\r\n'),Papa)
  assert.equal(data.rows.length,1)
  assert.equal(data.rows[0].uli,'0004')
  assert.equal(data.rows[0].course,'Caf\u00e9, NC II')
  assert.equal(data.rows[0].sex,'')
})
test('Reject empty, malformed or unrelated CSV',()=>{
  for(const text of ['','ULI,Sex','Cost,Total\n5,10','ULI,Course\n001,"broken'])assert.throws(()=>readFileData('test.csv',Buffer.from(text),Papa))
})

for(const format of ['xlsx','csv'])test('Round trip '+format+' recognized columns only',async()=>{
  const records=[{uli:'0012',course:'Driving, NC II',sex:'',first:'Ignored'},{uli:'00-A',course:'=1+1',sex:'Male'}]
  const parser=format==='xlsx'?X:Papa
  const file=exportRecords(format,records,['uli','course','sex'],parser)
  const bytes=await file.arrayBuffer()
  const [sheet]=readFileData('download.'+format,bytes,parser)
  assert.equal(sheet.rows.length,2)
  assert.equal(sheet.rows[0].uli,'0012')
  assert.equal(sheet.rows[0].course,'Driving, NC II')
  assert.equal(sheet.rows[0].sex,'')
  assert.equal(sheet.rows[1].course,format==='xlsx'?'=1+1':"'=1+1")
  if(format==='xlsx'){
    const ws=X.read(bytes).Sheets.Sheet1
    assert.equal(ws.B3.t,'s')
    assert.equal(ws.B3.f,undefined)
    assert.equal(ws['!ref'],'A1:C3')
  }else assert.ok(!await file.text().then(text=>text.includes('Ignored')))
})

test('program catalog imports all titles without adding training records',async()=>{
  const {readFileSync}=await import('node:fs')
  const {qualifications,programTable,select}=await import('./public/analytics.js')
  const bytes=readFileSync(new URL('./Programs.xlsx',import.meta.url))
  const [catalog]=readFileData('Programs.xlsx',bytes,X)
  assert.equal(catalog.rows.length,0)
  assert.equal(new Set(catalog.catalog).size,25)
  assert.deepEqual(catalog.catalog,qualifications)
  const book=X.read(bytes,{type:'buffer'})
  X.utils.book_append_sheet(book,X.utils.aoa_to_sheet([['ULI','Qualification/Program Title'],
    ...qualifications.map((title,id)=>[String(id),title.toUpperCase()]),['0','Automotive Servicing NC I']]),'Roster')
  const sheets=readFileData('mixed.xlsx',X.write(book,{type:'array',bookType:'xlsx'}),X)
  assert.equal(sheets.length,1)
  const rows=prepare(sheets[0].rows)
  assert.equal(rows.length,26)
  const table=programTable(rows,sheets[0].catalog,true)
  assert.equal(table.length,25)
  assert.ok(table.every(item=>item.n===1))
  assert.equal(select(rows,{course:'automotive servicing nc i'}).selected.length,2)
  const file=exportRecords('xlsx',sheets[0].rows,['uli','course'],X)
  const [again]=readFileData('export.xlsx',await file.arrayBuffer(),X)
  assert.deepEqual(again.rows,sheets[0].rows)
})
