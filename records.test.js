import test from 'node:test'
import assert from 'node:assert/strict'
import {parseRows,prepare,select,count,distribution,quality,training,programRows,dateValue,percent} from './public/analytics.js'

const optional=['Complete Address of Provider/Training Venue (For Mobile Training)','Type of Disability','Causes of Disability','Graduation Date']
const header=['Other',' Gender ','LAST NAME','first name','Middle Name','Scholar Type','ULI','Delivery Mode','Date Started','Training Results','Scholarship Type','Course']
const values=[header,['ignored'],[],
  ['',' MALE ','Lee',' Ann ','',' scholar ','001','IBT','2024-02-29',' COMPLETED ','Step','A'],
  ['','male','Lee','Ann','','Scholar','001','CBT','1/1/2024','','TWSP','B'],
  ['','female','Lee','Ann','','NON-Scholar','002','CBT','1/1/2024','','','B'],
  ['','other','Chan','','','','','wrong','2/30/2024','Completed'],
  ['','male','James','','','Scholar','003','IBT','','Completed','STEP']]
test('Sheet1 ignores absent and duplicate name columns',()=>{
  const headings=['ULI','Sex','Civil Status','Highest Educational Attainment','Employment Status Before the Training','Classification of Clients','Training Results','Training Status']
  const sheet=parseRows([headings,['001','Male']])
  assert.deepEqual(sheet.missing,['Classification of Worker','Qualification/Program Title','Delivery Mode','Date Started','Type of Scholarship',...optional])
  const legacy=parseRows([[...headings,'Family/Last Name','Surname','First Name','Middle Name'],['001','Male',,,,,,,'Lee','','Ann','J'],[,,,,,,,,'Name only']])
  assert.deepEqual(legacy,sheet)
})
const parsed=parseRows(values)
const rows=prepare(parsed.rows)
test('detect missing and ambiguous headers, preserve ULI and normalized values',()=>{
  assert.equal(rows.length,5)
  assert.equal(rows[0].uli,'001')
  for(const field of ['first','middle','last']) assert.ok(!(field in parsed.rows[0]))
  assert.equal(rows[2].status,'Non Scholar')
  assert.deepEqual(parsed.missing,['Civil Status','Highest Educational Attainment','Employment Status Before the Training','Classification of Worker','Classification of Clients',...optional])
  assert.deepEqual(parseRows([['sex','gender']]).ambiguous,['Sex'])
  assert.equal(parseRows([]).missing.length,17)
  assert.equal(dateValue('2023-02-29'),null)
  assert.equal(dateValue('12/31/2025'),Date.UTC(2025,11,31))
})
test('enrollment, completed without starts and filter-independent rate',()=>{
  assert.deepEqual(training(rows,rows,false),{applicants:5,enrolled:3,graduates:3,finished:1,denominator:3,rate:33.33})
  const {base,selected}=select(rows,{population:'Graduated'})
  assert.equal(training(selected,base,true).rate,50)
  assert.equal(training(selected,base,false).rate,33.33)
  assert.equal(training([],[],true).rate,0)
  assert.equal(percent(0,0),0)
  assert.equal(select(rows,{course:'b',mode:'community-based training',status:'non scholar',sex:'female'}).selected.length,1)
  assert.equal(select(rows,{}).selected.length,5)
  assert.equal(quality(rows)['Missing ULI'],1)
  assert.equal(quality(rows)['Completed without a valid start'],2)
  assert.equal(quality(prepare([...parsed.rows,{...parsed.rows[0],sex:'Female'}]))['ULIs with conflicting sex values'],1)
})
test('distinct ULIs and overlapping programs, updates and deletions',()=>{
  const {aid}=select(rows,{})
  assert.equal(count(aid,true),2)
  assert.equal(count(programRows(aid,'STEP'),true),1)
  assert.equal(count(programRows(aid,'TWSP'),true),1)
  assert.ok(distribution(aid,'program',true).overlap)
  assert.equal(distribution(aid,'program',false).overlap,false)
  const edited=prepare([...parsed.rows.slice(0,2),{...parsed.rows[2],status:'Scholar',program:'STEP',mode:'IBT',result:'completed'}])
  assert.equal(count(programRows(edited,'STEP'),true),2)
  assert.equal(training(edited,edited,true).rate,100)
  assert.equal(select(edited,{mode:'institution-based training'}).selected.length,2)
})
test('combined venue, disability, cause, education and result filters',()=>{
  const data=prepare(parseRows([['ULI',...optional.slice(0,3),'Highest Educational Attainment','Training Results'],
    ['001','Batangas','Hearing','Injury','College Graduate','Completed'],
    ['002','Batangas','Hearing','Illness','College Graduate','Completed'],
    ['003','Batangas','','','College Graduate','Completed']]).rows)
  const filtered=select(data,{venue:'batangas',disability:'hearing',cause:'injury',education:'college graduate',result:'completed'})
  assert.deepEqual(filtered.selected.map(row=>row.uli),['001'])
  assert.equal(distribution(data,'cause',false).total,2)
})
test('unique enrollment outcome slices partition trainees with multiple enrollments',()=>{
  const completed=select(rows,{method:'Unique Trainees',completion:'Completed'})
  const other=select(rows,{method:'Unique Trainees',completion:'Other enrolled'})
  assert.deepEqual(completed.selected.map(row=>row.uli),['001'])
  assert.deepEqual(other.selected.map(row=>row.uli),['002'])
})

test('start and graduation dates filter independently or together across years',()=>{
  const data=prepare(parseRows([['ULI','Date Started','Date Finished (mm-dd-yyyy)','Training Results'],
    ['A','2024-02-29','1/5/2025','Completed'],
    ['B','02/15/2025','2025-04-30','completed'],
    ['C','2024-01-01','2025-01-01','Ongoing'],
    ['D','','2026-01-01','Completed'],
    ['E','2024-02-30','','Completed'],
    ['F','2024-03-01','2025-02-29','Completed']]).rows)
  const ids=filters=>select(data,filters).selected.map(r=>r.uli)
  assert.deepEqual(ids({startMonth:'2'}),['A','B'])
  assert.deepEqual(ids({startYear:'2024'}),['A','C','F'])
  assert.deepEqual(ids({graduationMonth:'1'}),['A','D'])
  assert.deepEqual(ids({graduationYear:'2025'}),['A','B'])
  assert.deepEqual(ids({startMonth:'2',startYear:'2024',graduationYear:'2025',graduationMonth:'1'}),['A'])
  assert.deepEqual(ids({graduationMonth:'1',startYear:'2025'}),[])
  assert.deepEqual(ids({population:'Graduated'}),['A','B','D','E','F'])
  assert.deepEqual(ids({}),['A','B','C','D','E','F'])
})
test('explicit graduation date takes priority over the scheduled finish date',()=>{
  const data=prepare(parseRows([['Date Graduated','Date Finished','Training Results'],
    ['2026-03-01','2026-02-28','Completed']]).rows)
  assert.equal(data[0].graduationMonth,'3')
  assert.equal(data[0].graduationYear,'2026')
})

test('multiple chart choices match either value and respect other fields',()=>{
  const rows=[{course:'A',program:'X'},{course:'B',program:'X'},{course:'C',program:'X'},{course:'A',program:'Y'}]
  assert.deepEqual(select(rows,{course:new Set(['a','b']),program:'x'}).selected,rows.slice(0,2))
})

test('date menus combine years and months across both periods',()=>{
  const rows=prepare([
    {start:'2024-01-01',result:'Completed',graduation:'2024-03-01'},
    {start:'2025-02-01',result:'Completed',graduation:'2025-04-01'},
    {start:'2025-02-01',result:'Completed',graduation:'2025-06-01'},
    {start:'2023-01-01',result:'Completed',graduation:'2024-03-01'}
  ])
  const years=new Set(['2024','2025'])
  assert.deepEqual(select(rows,{startYear:years,startMonth:new Set(['1','2']),
    graduationYear:years,graduationMonth:new Set(['3','4'])}).selected,rows.slice(0,2))
})
test('combined populations include overlapping records once and outcomes require enrollment',()=>{
  const rows=[{enrolled:true,graduated:true},{enrolled:true},{graduated:true},{}]
  const population=new Set(['Enrolled','Graduated'])
  assert.deepEqual(select(rows,{population}).selected,rows.slice(0,3))
  const completion=new Set(['Completed','Other enrolled'])
  assert.deepEqual(select(rows,{population,completion}).selected,rows.slice(0,2))
})
