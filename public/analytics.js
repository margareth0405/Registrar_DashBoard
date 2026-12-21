export const fields = {
  uli:'ULI',
  sex:'Sex', civil:'Civil Status', education:'Highest Educational Attainment',
  employment:'Employment Status Before the Training', worker:'Classification of Worker',
  course:'Qualification/Program Title', client:'Classification of Clients',
  mode:'Delivery Mode', start:'Date Started', result:'Training Results',
  status:'Scholarship Status', program:'Type of Scholarship',
  venue:'Complete Address of Provider/Training Venue (For Mobile Training)',
  disability:'Type of Disability',cause:'Causes of Disability',graduation:'Graduation Date'
}
export const modes = ['Institution-Based Training','Community-Based Training']
export const statuses = ['Scholar','Non Scholar']
export const sexes = ['Female','Male']
export const clean = v => String(v ?? '').trim().replace(/\s+/g,' ')
export const key = v => clean(v).toLowerCase()
export const qualifications=[
  'Automotive Servicing NC I',
  'Automotive Servicing NC III',
  'Basic Construction Painting',
  'Basic Electrical Training',
  'Basic Solar Lighting and Charging System (Off-Grid)',
  'Bread and Pastry Production NC II',
  'Bread Making',
  'Construction Painting NC II',
  'Defensive Driving',
  'Diagnose and Repair Engine Mechanical System',
  'Driving NC II',
  'Electrical Installation and Maintenance NC II',
  'Electrical Installation and Maintenance NC III',
  'Electro-Mechanical Technology',
  'Electronic Products Assembly and Servicing NC II',
  'Install Motor Control System',
  'Meat Processing',
  'Mechatronics Servicing NC II',
  'Organic Agriculture Production NC II',
  'Pipefitting (Metallic) NC II',
  'Preventive Vehicle Maintenance',
  'PV Systems Installation NC II',
  'Shielded Metal Arc Welding (SMAW) NC I',
  'Shielded Metal Arc Welding (SMAW) NC II',
  'Table Skirting'
]
const qualificationNames=new Map(qualifications.map(title=>[key(title),title]))
export function isCatalog(sheet){
  return !sheet.ambiguous.length&&sheet.missing.length===Object.keys(fields).length-1&&!sheet.missing.includes(fields.course)
}
// A single title column describes offerings, not attendance.
export function withCatalog(sheets){
  const catalogs=sheets.filter(isCatalog)
  if(!catalogs.length)return sheets
  const catalog=[...new Set(catalogs.flatMap(sheet=>sheet.rows.map(row=>row.course)).filter(Boolean))]
  const records=sheets.filter(sheet=>!isCatalog(sheet))
  if(!records.length)return [{...catalogs[0],rows:[],catalog}]
  return records.map(sheet=>({...sheet,catalog}))
}
export function programTable(rows,catalog,unique){
  const titles=new Map(qualificationNames)
  for(const title of catalog)if(!titles.has(key(title)))titles.set(key(title),title)
  const counts=new Map()
  for(const {label,n} of distribution(rows,'course',unique).items){
    if(!titles.has(key(label)))titles.set(key(label),label)
    counts.set(key(label),n)
  }
  return [...titles].map(([value,title])=>({title,n:counts.get(value)||0})).sort((a,b)=>a.title.localeCompare(b.title))
}
const headerKey = v => key(v).replace(/[^a-z0-9]/g,'')
const aliases = {
  uli:['Unique Learner Identifier','ULI (Unique Learner Identifier)'],
  sex:['Gender'],
  venue:['Complete Address of Provider/Training Venue','Training Venue','Venue'],
  cause:['Cause of Disability'],disability:['Disability Type'],
  employment:['Employment Status','Employment Status Before Training'],
  status:['Training Status','Training Status/Scholarship Status','Scholar Type'],
  course:['Course','Program Title','Qualification'],program:['Scholarship Type','Type of Scholarships'],
  start:['Date Started (mm-dd-yyyy)','Start Date','Training Start Date'],
  graduation:['Date Graduated','Date of Graduation','Graduation Date (mm-dd-yyyy)','Date Graduated (mm-dd-yyyy)']

}
export function parseRows([header=[],...values]){
  const names = header.map(headerKey)
  const missing=[], ambiguous=[], indices={}
  for(const [field,label] of Object.entries(fields)){
    const accepted = [label,...aliases[field]||[]].map(headerKey)
    let matches = names.flatMap((name,i)=>accepted.includes(name)?[i]:[])
    if(field==='graduation'&&!matches.length){
      const alternatives=['Date Finished','Date Completed','Completion Date','Date of Completion','Training End Date','End Date']
      const keys=alternatives.map(headerKey)
      matches=names.flatMap((name,i)=>keys.includes(name.replace(/mmddyyyy$/,''))?[i]:[])
    }
    if(matches.length===1) indices[field]=matches[0]
    else (matches.length?ambiguous:missing).push(label)
  }
  const rows=[]
  for(const cells of values){
    const row={}
    for(const field of Object.keys(fields)){
      const value = cells[indices[field]]
      row[field]=field==='uli'?String(value??'').trim():clean(value)
    }
    if(Object.values(row).some(Boolean)) rows.push(row)
  }
  return {rows,missing,ambiguous}
}

export function dateValue(value){
  // Text dates follow the sheet's US month/day convention or ISO year first.
  const text=clean(value)
  let y,m,d
  const iso=text.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/)
  const us=text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if(iso) [,y,m,d]=iso.map(Number)
  else if(us) [,m,d,y]=us.map(Number)
  else return null
  const date=new Date(Date.UTC(y,m-1,d))
  return date.getUTCFullYear()===y && date.getUTCMonth()===m-1 && date.getUTCDate()===d ? date.getTime():null
}
export const dateFilters=['startMonth','startYear','graduationMonth','graduationYear']
export const months=Array.from({length:12},(_,i)=>new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(Date.UTC(2024,i,1)))
function dateParts(value){
  const stamp=dateValue(value)
  if(stamp===null)return ['','']
  const date=new Date(stamp)
  return [String(date.getUTCMonth()+1),String(date.getUTCFullYear())]
}
const known = {
  mode:new Map(modes.flatMap((v,i)=>{
    const code=i?'cbt':'ibt'
    return [code,headerKey(v),headerKey(v)+code,code+headerKey(v)].map(k=>[k,v])
  })),
  status:new Map([['scholar',statuses[0]],['non scholar',statuses[1]],['non-scholar',statuses[1]],['nonscholar',statuses[1]]]),
  sex:new Map(sexes.map(v=>[key(v),v]))
}
export const dynamic=['civil','education','employment','worker','course','client','program','venue','disability','cause','result']
export function prepare(rows){
  const labels = new Map()
  return rows.map(source=>{
    const graduated=key(source.result)==='completed'
    const [startMonth,startYear]=dateParts(source.start)
    const [graduationMonth,graduationYear]=graduated?dateParts(source.graduation):['','']
    const r={...source, enrolled:!!startYear, graduated,startMonth,startYear,graduationMonth,graduationYear}
    for(const field of Object.keys(known)){
      const code=field==='mode'?headerKey(source[field]):key(source[field])
      r[field]=known[field].get(code)||''
    }
    for(const field of dynamic){
      const code=key(source[field])
      if(field==='course'&&qualificationNames.has(code)){r.course=qualificationNames.get(code);continue}
      const id=field+':'+code
      if(!labels.has(id)) labels.set(id,field==='program' && ['step','twsp','pesfa'].includes(code)?code.toUpperCase():source[field])
      r[field]=labels.get(id)
    }
    r.raw=source
    return r
  })
}
export const percent=(n,total)=>total?Number((100*n/total).toFixed(2)):0
export const count=(rows,unique)=>unique?new Set(rows.map(r=>r.uli).filter(Boolean)).size:rows.length
export const enrolled=r=>r.enrolled
export const graduated=r=>r.graduated
export const scholar=r=>r.status===statuses[0]
export const programRows=(rows,name)=>rows.filter(r=>scholar(r)&&r.program===name)
export function training(rows,base,unique){
  const started=base.filter(enrolled)
  const denominator=count(started,unique)
  const finished=count(started.filter(graduated),unique)
  return {applicants:count(rows,unique),enrolled:count(rows.filter(enrolled),unique),
    graduates:count(rows.filter(graduated),unique),finished,denominator,rate:percent(finished,denominator)}
}
export const filterFields=['mode','sex','status',...dynamic]
function matches(selection,value){
  return selection instanceof Set?selection.has(value):selection===value
}
export function select(rows,filters){
  let base=rows.filter(r=>dateFilters.every(f=>!filters[f]||matches(filters[f],r[f])||Number.isInteger(filters[f])&&String(filters[f])===r[f]) &&
    filterFields.every(f=>!filters[f]||matches(filters[f],key(r[f]))))
  if(filters.completion){
    const completed=matches(filters.completion,'Completed')
    const other=matches(filters.completion,'Other enrolled')
    const finished=filters.method&&other?new Set(base.filter(r=>r.enrolled&&r.graduated).map(r=>r.uli)):null
    base=base.filter(r=>r.enrolled&&(r.graduated?completed:other&&!finished?.has(r.uli)))
  }
  const selected=filters.population?base.filter(r=>
    (enrolled(r)&&matches(filters.population,'Enrolled'))||
    (graduated(r)&&matches(filters.population,'Graduated'))):base
  return {base,selected,aid:selected.filter(enrolled)}
}
export function distribution(rows,field,unique,defaults=[]){
  const groups=new Map(defaults.map(v=>[v,[]]))
  const valid=rows.filter(r=>r[field] && (!unique||r.uli))
  for(const row of valid){
    if(!groups.has(row[field])) groups.set(row[field],[])
    groups.get(row[field]).push(row)
  }
  const total=count(valid,unique)
  const items=Array.from(groups,([label,list])=>({label,n:count(list,unique)}))
  return {items,total,overlap:items.reduce((sum,i)=>sum+i.n,0)>total,
    missing:rows.filter(r=>!r[field]).length}
}
export function quality(rows){
  const seen=new Map(), conflicts=new Set()
  for(const row of rows){
    const sex=key(row.raw.sex)
    if(!row.uli || !sex) continue
    if(seen.has(row.uli) && seen.get(row.uli)!==sex) conflicts.add(row.uli)
    seen.set(row.uli,sex)
  }
  const tally=fn=>rows.filter(fn).length
  return {
    'Missing ULI':tally(r=>!r.uli),
    'Invalid start date':tally(r=>r.start&&!r.enrolled),
    'Blank start date':tally(r=>!r.start),
    'Unclassified scholarship status':tally(r=>!r.status),
    'Unclassified delivery mode':tally(r=>!r.mode),
    'Missing or unclassified profile fields':tally(r=>!r.sex||!r.civil||!r.education||!r.employment||!r.worker||!r.client),
    'Completed without a valid start':tally(r=>r.graduated&&!r.enrolled),
    'Scholars without a program':tally(r=>scholar(r)&&!r.program),
    'Non-scholars with a program':tally(r=>r.status===statuses[1]&&r.program),
    'ULIs with conflicting sex values':conflicts.size
  }
}

// Keep every training record. Unique counts are calculated after combining tabs.
export function worksheetViews(sheets){
  if(sheets.length<2)return sheets
  const populated=sheets.filter(s=>s.rows.length)
  const sources=populated.length?populated:sheets
  const missing=[],partial=[]
  for(const label of Object.values(fields)){
    const absent=sources.filter(s=>s.missing.includes(label)||s.ambiguous.includes(label))
    if(absent.length===sources.length)missing.push(label)
    else if(absent.length)partial.push(label)
  }
  return [...sheets,{id:'all',name:'All worksheets ('+sheets.length+')',
    catalog:sheets[0].catalog,rows:sheets.flatMap(s=>s.rows),missing,partial,ambiguous:[]}]
}
