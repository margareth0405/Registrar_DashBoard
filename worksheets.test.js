import test from 'node:test'
import assert from 'node:assert/strict'
import {readWorksheets} from './worksheets.js'
import {worksheetViews,count,fields} from './public/analytics.js'

function tab(sheetId,title,rows,hidden=false){
  return {properties:{sheetId,title,hidden,sheetType:'GRID'},
    data:[{rowData:rows.map(row=>({values:row.map(formattedValue=>({formattedValue}))}))}]}
}
const first=tab(0,'2025',[['ULI','Sex'],['001','Female']])
test('worksheet discovery excludes hidden tabs and flags incompatible headings',()=>{
  const {sheets,skipped}=readWorksheets({sheets:[first,tab(1,'Backup',[['ULI']],true),tab(2,'Notes',[['Notes']])]})
  assert.deepEqual(skipped,['Notes'])
  assert.deepEqual(worksheetViews(sheets).map(s=>s.id),['0'])
})
test('new tabs combine reordered headers and preserve repeat training records',()=>{
  const second=tab(3,'2026',[['Course','Unique Learner Identifier'],['A','001'],['B','002']])
  const views=worksheetViews(readWorksheets({sheets:[first,second]}).sheets)
  assert.deepEqual(views.map(s=>s.id),['0','3','all'])
  const all=views[2]
  assert.equal(count(all.rows,false),3)
  assert.equal(count(all.rows,true),2)
  assert.equal(all.rows[1].course,'A')
  assert.ok(all.partial.includes(fields.sex))
  assert.ok(all.missing.includes(fields.start))
})

test('Google Sheets program lists stay separate from roster totals',()=>{
  const programs=tab(4,'Programs',[['Qualification/Program Title'],['Driving NC II'],['New qualification']])
  const {sheets}=readWorksheets({sheets:[programs,first]})
  assert.equal(sheets.length,1)
  assert.deepEqual(sheets[0].catalog,['Driving NC II','New qualification'])
  assert.equal(sheets[0].rows.length,1)
})
