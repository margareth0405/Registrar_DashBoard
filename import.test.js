import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import Papa from 'papaparse'
import {readFileData} from './public/import-data.js'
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
