import {searchable} from './search-filter.js'
import {months,dateFilters,fields,prepare,select,filterFields,modes,sexes,statuses,key,count,percent,training,
  distribution,scholar,programRows,enrolled,graduated} from './analytics.js'

const $=selector=>document.querySelector(selector)
function node(tag,text='',className=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=className
  return el
}
const pages=['Overview','Training','Scholarships','Trainee Profiles']
const content=$('#content')
let page=0, rows=[], charts=[], unavailable=new Set(), unique=false, unit=''
let previous,timer,busy=false,failures=0,locked=false
const filters={population:'',method:'',completion:'',...Object.fromEntries([...dateFilters,...filterFields].map(f=>[f,'']))}
const fixed={
  completion:['All outcomes','Completed','Other enrolled'],
  population:['All Applicants','Enrolled','Graduated'],
  method:['Training Records','Unique Trainees'],
  mode:['All Delivery Modes',...modes],
  sex:['All sexes',...sexes],status:['All statuses',...statuses]
}
const labels={...fields,startMonth:'Start month',startYear:'Start year',graduationMonth:'Graduation month',graduationYear:'Graduation year',venue:'Training venue',completion:'Enrollment outcome',population:'Population',method:'Counting method',mode:'Delivery mode',course:'Course',
  sex:'Sex',status:'Scholarship status',program:'Scholarship program'}
const controls={},searchControls={}
for(const [index,name] of pages.entries()){
  const tab=node('button',name)
  tab.onclick=()=>{page=index;render();window.scrollTo(0,0)}
  $('nav').append(tab)
}
for(const field of Object.keys(filters)){
  const label=node('label',labels[field])
  const control=controls[field]=node('select')
  control.id=field
  control.onchange=()=>{if(field==='completion'&&control.value)applyFilter(field,control.value)
    else {filters[field]=control.value;render()}}
  label.append(control)
  if(dateFilters.includes(field)){
    control.setAttribute('aria-label',labels[field])
    label.firstChild.remove()
    $(field.startsWith('start')?'#startPeriod':'#graduationPeriod').append(label)
  }else if(field==='method'||field==='population') $('#filters').append(label)
  searchControls[field]=searchable(control,labels[field])
}
const reset=node('button','Reset filters')
const shownMonths={start:new Set(),graduation:new Set()}
const shownYears={start:'',graduation:''}
function clearFilters(){
  shownYears.start=shownYears.graduation=''
  for(const field in filters) filters[field]=''
  for(const selection of Object.values(shownMonths))selection.clear()
}
reset.onclick=()=>{
  clearFilters()
  options()
  render()
}
$('.filter-footer').append(reset)
function options(){
  for(const [field,control] of Object.entries(controls)){
    if(dateFilters.includes(field)){
      const isMonth=field.endsWith('Month')
      const years=[...new Set(rows.map(row=>row[field]).filter(Boolean))].sort().reverse()
      const choices=isMonth?months.map((month,i)=>new Option(month,String(i+1))):years.map(year=>new Option(year,year))
      if(!isMonth&&filters[field]&&!years.includes(filters[field]))choices.push(new Option(filters[field],filters[field]))
      control.replaceChildren(new Option(isMonth?'All months':'All years',''),...choices)
      control.value=filters[field]
      control.disabled=!years.length&&!filters[field]
      continue
    }
    const values=fixed[field]||['All',
      ...new Set(rows.map(r=>r[field]).filter(Boolean).sort((a,b)=>a.localeCompare(b)))]
    const current=filters[field], prior=control.selectedOptions[0]?.textContent
    control.replaceChildren(...values.map((text,i)=>new Option(text,i===0?'':filterFields.includes(field)?key(text):text)))
    if(current && !Array.from(control.options).some(o=>o.value===current)) control.add(new Option(prior||current,current))
    control.value=current
    control.parentElement.hidden=filterFields.includes(field)&&!current&&!rows.some(r=>r[field])
  }
}
options()
const available=field=>!unavailable.has(fields[field])
const metric=(field,value)=>available(field)?value:'Unavailable'
function group(className='grid'){
  const grid=node('div','',className)
  content.append(grid)
  return grid
}
function cards(entries){
  const grid=group('cards')
  for(const [label,value] of entries){
    const card=node('div','','card')
    card.append(node('small',label),node('strong',value.toLocaleString('en-US'),value==='Unavailable'?'unavailable':''))
    grid.append(card)
  }
}
let palette,ink,surface
function themeColors(){
  const css=getComputedStyle(document.documentElement)
  const token=name=>css.getPropertyValue('--'+name).trim()
  palette=token('palette').split(' ')
  ink=token('navy')
  surface=token('surface')
  Chart.defaults.color=token('muted')
  Chart.defaults.borderColor=token('edge')
}
themeColors()
window.addEventListener('themechange',()=>{
  if(locked)return
  themeColors()
  if(previous!==undefined)render()
})
function applyFilter(field,value){
  filters[field]=filters[field]===value?'':value
  controls[field].value=filters[field]
  if(field==='completion'&&filters.completion==='Other enrolled'&&filters.population==='Graduated'){
    controls.population.value=filters.population=''
  }
  render()
}
function showFilters(){
  const active=$('#activeFilters')
  active.replaceChildren()
  for(const [field,value] of Object.entries(filters)){
    if(!value)continue
    const text=labels[field]+' \u00b7 '+controls[field].selectedOptions[0].textContent
    const chip=node('button',text+' \u00d7')
    chip.setAttribute('aria-label','Remove filter '+text)
    chip.onclick=()=>applyFilter(field,value)
    active.append(chip)
  }
}
function chartFilter(field){
  const source=controls[field]
  if(!source.isConnected)return source.parentElement
  // Several charts can share the delivery mode selection.
  const label=node('label',labels[field])
  const copy=source.cloneNode(true)
  copy.id=field+'-'+charts.length
  copy.value=source.value
  copy.onchange=()=>{
    source.value=copy.value
    source.onchange()
  }
  label.append(copy)
  searchable(copy,labels[field]).sync()
  return label
}
function ring(grid,title,items,choose,centerText,caption,field){
  const total=items.reduce((sum,item)=>sum+item.n,0)
  if(!total)return
  const el=node('article','','box')
  const frame=node('div','','plot'),canvas=node('canvas')
  canvas.setAttribute('aria-label',title)
  canvas.setAttribute('role','img')
  frame.append(canvas)
  const legend=node('ul','','legend')
  const colors=items.map((item,i)=>{
    const index=item.colorIndex??i
    return palette[index]||'hsl('+Math.round(index*137.508%360)+' 63% '+
      (document.documentElement.dataset.theme==='dark'?'67%':'42%')+')'
  })
  const value=i=>items[i].n.toLocaleString('en-US')+' ('+percent(items[i].n,total)+'%)'
  items.forEach((item,i)=>{
    const li=node('li'),button=node('button'),dot=node('i')
    dot.style.background=colors[i]
    button.append(dot,node('span',item.label),node('b',value(i)))
    button.disabled=!item.n
    button.title='Filter by '+item.label
    button.onclick=()=>choose(item)
    li.append(button)
    legend.append(li)
  })
  const body=node('div','','chart-body')
  body.append(frame,legend)
  const heading=node('div','','chart-heading')
  heading.append(node('h2',title))
  if(field)heading.append(chartFilter(field))
  el.append(heading,body)
  grid.append(el)
  const center={id:'center',afterDraw(chart){
    const {ctx,chartArea:{left,right,top,bottom}}=chart
    const x=(left+right)/2,y=(top+bottom)/2
    ctx.save()
    ctx.fillStyle=ink
    ctx.font='bold 24px system-ui'
    ctx.textAlign='center'
    ctx.fillText(centerText??total.toLocaleString('en-US'),x,y,120)
    ctx.font='12px system-ui'
    ctx.fillStyle=Chart.defaults.color
    ctx.fillText(caption??unit,x,y+20,120)
    ctx.restore()
  }}
  charts.push(new Chart(canvas,{
    type:'doughnut',
    data:{labels:items.map(item=>item.label),datasets:[{
      data:items.map(item=>item.n),backgroundColor:colors,borderColor:surface,
      borderWidth:items.length>24?1:2,hoverOffset:5
    }]},
    plugins:[center],
    options:{responsive:true,maintainAspectRatio:false,animation:false,cutout:'70%',
      onHover:(_,hits)=>{canvas.style.cursor=hits.length?'pointer':'default'},
      onClick:(_,hits)=>{if(hits.length)choose(items[hits[0].index])},
      plugins:{legend:{display:false},tooltip:{callbacks:{label:ctx=>value(ctx.dataIndex)}}}
    }
  }))
}
function dist(grid,title,list,field){
  if(!available(field))return
  const {items,overlap}=distribution(list,field,unique)
  items.sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label))
  ring(grid,title,items,item=>applyFilter(field,key(item.label)),undefined,overlap?'memberships':unit,field)
  if(overlap)grid.lastElementChild.append(node('p','Percentages count each trainee once per category.'))
}
document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.month-menu[open]')){
    if(!menu.contains(event.target))menu.open=false
  }
})
function monthRing(grid,list,period,title){
  const field=period+'Month'
  const yearField=period+'Year'
  const years=[...new Set(list.map(row=>row[yearField]).filter(Boolean))].sort().reverse()
  if(!years.length)return
  const year=years.includes(shownYears[period])?shownYears[period]:''
  const records=year?list.filter(row=>row[yearField]===year):list
  const {items,overlap}=distribution(records,field,unique)
  items.sort((a,b)=>Number(a.label)-Number(b.label))
  const heading=title
  const selection=shownMonths[period]
  const visible=items.filter(item=>!selection.size||selection.has(item.label))
  if(visible.length){
    ring(grid,heading,visible.map(item=>({...item,value:item.label,colorIndex:Number(item.label)-1,label:months[Number(item.label)-1]})),
      item=>applyFilter(field,item.value),undefined,overlap?'memberships':unit)
    if(overlap)grid.lastElementChild.append(node('p','Each trainee counts once per month.'))
  }else{
    const empty=node('article','','box')
    const header=node('div','','chart-heading')
    header.append(node('h2',heading))
    empty.append(header,node('p','No records for this selection. Try another month or year.'))
    grid.append(empty)
  }
  const picker=node('div','','month-picker')
  picker.setAttribute('role','group')
  picker.setAttribute('aria-label',title+' — months to show')
  const menu=node('details','','month-menu')
  const summary=node('summary',selection.size===0?'All months':selection.size===1?months[Number([...selection][0])-1]:selection.size+' months')
  summary.id=period+'-months'
  const panel=node('div','','month-panel')
  const all=node('button','All months')
  panel.append(all)
  const checks=[]
  months.forEach((name,i)=>{
    const value=String(i+1)
    if(!selection.has(value)&&!items.some(item=>item.label===value))return
    const label=node('label',name)
    const check=node('input')
    check.type='checkbox'
    check.value=value
    label.prepend(check)
    checks.push(check)
    panel.append(label)
  })
  menu.ontoggle=()=>{
    if(menu.open)for(const check of checks)check.checked=selection.has(check.value)
  }
  menu.onkeydown=event=>{
    if(event.key==='Escape'){menu.open=false;summary.focus()}
  }
  const apply=node('button','Apply')
  all.onclick=apply.onclick=event=>{
    selection.clear()
    if(event.currentTarget===apply)for(const check of checks)if(check.checked)selection.add(check.value)
    render()
    document.getElementById(summary.id)?.focus({preventScroll:true})
  }
  panel.append(apply)
  menu.append(summary,panel)
  const yearSelect=node('select')
  yearSelect.id=period+'-chart-year'
  yearSelect.setAttribute('aria-label',title+' year')
  if(years.length>1)yearSelect.add(new Option('All years',''))
  for(const y of years)yearSelect.add(new Option(y,y))
  yearSelect.value=years.length===1?years[0]:year
  yearSelect.disabled=years.length===1
  yearSelect.onchange=()=>{
    shownYears[period]=yearSelect.value
    render()
    document.getElementById(yearSelect.id)?.focus({preventScroll:true})
  }
  picker.append(menu,yearSelect)
  grid.lastElementChild.querySelector('.chart-heading').append(picker)
}
function trainingView(selected,base){
  const t=training(selected,base,unique)
  const dateRestricted=filters.graduationYear||filters.graduationMonth
  const rate=!dateRestricted&&available('start')&&available('result')&&t.denominator
  if(dateRestricted){
    const distinct=field=>metric(field,new Set(selected.map(row=>row[field]).filter(Boolean)).size)
    cards([[unique?'Unique graduates':'Graduation records',t.graduates],['Courses',distinct('course')],
      ['Training venues',distinct('venue')],['Delivery modes',distinct('mode')]])
  }else{
    cards([['Total applicants',t.applicants],['Total enrolled',metric('start',t.enrolled)],
      ['Total graduates',metric('result',t.graduates)],['Graduation rate',rate?t.rate+'%':'Unavailable']])
  }
  const grid=group()
  if(page===1){
    monthRing(grid,selected,'start','Starts by month')
    monthRing(grid,selected,'graduation','Graduations by month')
  }
  if(rate)ring(grid,'Graduation rate',[
    {label:'Completed',n:t.finished,value:'Completed'},
    {label:'Other enrolled',n:t.denominator-t.finished,value:'Other enrolled'}
  ],item=>applyFilter('completion',item.value),t.rate+'%','of enrolled','completion')
  dist(grid,'Delivery mode',selected,'mode')
  if(page===1){
    dist(grid,'Enrollment by delivery mode',selected.filter(enrolled),'mode')
    dist(grid,'Graduation by delivery mode',selected.filter(graduated),'mode')
    dist(grid,'Training results',selected,'result')
    dist(grid,'Training venue',selected,'venue')
  }
  if(page===0){
    cards([...sexes,...statuses].map(label=>{
      const field=sexes.includes(label)?'sex':'status'
      return ['Total '+label,metric(field,count(selected.filter(r=>r[field]===label),unique))]
    }))
    const profiles=group()
    dist(profiles,'Sex distribution',selected,'sex')
    dist(profiles,'Scholarship status',selected,'status')
  }
}
function scholarships(list,hasEnrollment){
  const scholars=list.filter(scholar),nonScholars=list.filter(r=>r.status===statuses[1])
  if(hasEnrollment&&available('status')){
    const lists=[scholars,nonScholars,programRows(list,'STEP'),programRows(list,'TWSP')]
    cards(['Unique Scholars','Unique Non-Scholars','STEP Beneficiaries','TWSP Beneficiaries'].map((label,i)=>
      [label,!available('uli')||i>=2&&!available('program')?'Unavailable':count(lists[i],true)]))
  }
  const grid=group()
  dist(grid,'Scholarship status',list,'status')
  dist(grid,'Scholarship programs',list,'program')
  dist(grid,'Scholars by delivery mode',scholars,'mode')
  dist(grid,'Non-scholars by delivery mode',nonScholars,'mode')
}
let exportView=[],exportSnapshot,exportWorker
const exportButton=$('#export'),exportDialog=$('#exportDialog'),download=$('#download')
const exportScope=$('#exportScope'),exportFormat=$('#exportFormat')
exportButton.onclick=()=>{
  if(locked||!rows.length)return
  // Pin the records and column list while Google Sheets continues syncing.
  exportSnapshot={filtered:exportView,all:rows,columns:Object.keys(fields).filter(available)}
  $('#exportSource').textContent=localSheets?$('#filename').textContent+' / '+worksheet.selectedOptions[0].textContent:'Google Sheets / '+liveSheet.selectedOptions[0].textContent
  exportScope.options[0].textContent='Current view ('+exportView.length+')'
  exportScope.options[0].disabled=!exportView.length
  exportScope.options[1].textContent=(!localSheets&&liveId==='all'?'All worksheets':'Entire worksheet')+' ('+rows.length+')'
  exportScope.value=exportView.length?'filtered':'all'
  $('#exportError').textContent=''
  exportDialog.showModal()
}
function stopExport(){
  exportWorker?.terminate()
  exportWorker=null
  download.disabled=exportFormat.disabled=exportScope.disabled=false
  download.textContent='Download'
}
$('#cancelExport').onclick=()=>exportDialog.close()
exportDialog.onclose=()=>{stopExport();exportSnapshot=null}
download.onclick=()=>{
  if(locked||!exportSnapshot||exportWorker)return
  const format=exportFormat.value,scope=exportScope.value
  const records=exportSnapshot[scope].map(row=>row.raw)
  $('#exportError').textContent=''
  download.disabled=exportFormat.disabled=exportScope.disabled=true
  download.textContent='Preparing...'
  function fail(){
    stopExport()
    $('#exportError').textContent='Could not create the file. Try fewer records or another format.'
  }
  try{
    exportWorker=new Worker('/import-worker.js')
    exportWorker.onerror=fail
    exportWorker.onmessage=({data})=>{
      if(locked||!exportDialog.open)return
      if(!data.blob)return fail()
      const link=document.createElement('a')
      const url=URL.createObjectURL(data.blob)
      link.href=url
      link.download='Registrar-'+scope+'-'+new Date().toISOString().slice(0,10)+'.'+format
      exportDialog.append(link)
      link.click()
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),30000)
      exportDialog.close()
    }
    exportWorker.postMessage({action:'export',format,records,columns:exportSnapshot.columns})
  }catch{fail()}
}
function render(){
  if(locked)return
  charts.forEach(c=>c.destroy())
  charts=[]
  content.replaceChildren()
  $('h1').textContent=pages[page]
  Array.from($('nav').children).forEach((b,i)=>{
    b.classList.toggle('active',i===page)
    b.setAttribute('aria-pressed',String(i===page))
  })
  for(const control of Object.values(searchControls))control.sync()
  exportButton.disabled=!rows.length
  exportView=[]
  const note=$('#dateNote')
  const notices=[]
  if(rows.length&&!rows.some(r=>r.startYear))notices.push('A valid Date Started is needed for start filters.')
  if(rows.length&&!rows.some(r=>r.graduationYear))notices.push('Graduation filters need a Completed result and a valid Graduation Date or Date Finished.')
  if(filters.graduationYear||filters.graduationMonth)notices.push('Only dated graduates are included. Clear the graduation period to see the graduation rate.')
  note.textContent=notices.join(' ')
  note.hidden=!notices.length
  showFilters()
  if(previous===undefined)return
  unique=!!filters.method
  unit=unique?'unique trainees':'training records'
  const {base,selected,aid}=select(rows,filters)
  const hasEnrollment=rows.some(enrolled)
  const scholarshipRows=hasEnrollment?aid:selected
  exportView=page===2?scholarshipRows:selected
  $('#scope').textContent=count(exportView,unique)+' '+unit+
    (page===2?(hasEnrollment?' \u00b7 Enrolled only':' \u00b7 All selected applicants'):'')+
    ' \u00b7 Select a slice or label to filter.'
  if(selected.length){
    if(page<=1)trainingView(selected,base)
    if(page===2)scholarships(scholarshipRows,hasEnrollment)
    if(page===3){
      const grid=group()
      dist(grid,'Sex distribution',selected,'sex')
      dist(grid,'Civil status',selected,'civil')
      dist(grid,'Educational attainment',selected,'education')
      dist(grid,'Employment status',selected,'employment')
      dist(grid,'Employment type',selected,'worker')
      dist(grid,'Course distribution',selected,'course')
      dist(grid,'Client classification',selected,'client')
      dist(grid,'Type of disability',selected,'disability')
      dist(grid,'Causes of disability',selected,'cause')
    }
  }
  if(!content.textContent)content.append(node('p','No data for this selection. Try another period or reset the filters.','box empty-view'))
}
const refresh=$('#refresh')
const picker=$('#file'), importButton=$('#import'), worksheet=$('#worksheet')
let localSheets=null,worker=null,revision=0
const liveSheet=$('#liveSheet')
let liveId='',catalog='',fallbackNote=''
function updateWorksheets(data){
  const next=JSON.stringify(data.worksheets)
  if(next!==catalog){
    catalog=next
    liveSheet.replaceChildren(...data.worksheets.map(s=>new Option(s.name,s.id)))
    if(data.worksheets.length)liveSheet.add(new Option('All Sheets','all'))
  }
  $('#livePicker').hidden=!data.worksheets.length
  if(liveId&&liveId!==data.selected)fallbackNote='The previous worksheet is unavailable. Showing the default worksheet.'
  liveSheet.value=liveId=data.selected
  const notes=[fallbackNote]
  if(data.partial?.length)notes.push('Some worksheets lack usable columns for '+data.partial.join(', ')+'. Totals may be incomplete.')
  $('#sheetNote').textContent=liveId?notes.filter(Boolean).join(' '):'No visible worksheet has a ULI, Date Started or Training Results header in row 1.'
}
liveSheet.onchange=()=>{
  liveId=liveSheet.value
  fallbackNote=''
  revision++
  busy=false
  previous=undefined
  $('#sheetNote').textContent=$('#last').textContent=$('#scope').textContent=''
  display({missing:[],ambiguous:[],rows:[]},true)
  content.textContent='Loading worksheet…'
  sync()
}
function display(data,resetFilters=false){
  if(resetFilters)clearFilters()
  unavailable=new Set([...data.missing,...data.ambiguous])
  rows=prepare(data.rows)
  options()
  render()
}
function showSheet(){
  const sheet=localSheets[worksheet.selectedIndex]
  previous='local'
  display(sheet,true)
  $('#last').textContent=sheet.rows.length+' records loaded in this tab. Reloading returns to Google Sheets.'
}
worksheet.onchange=showSheet
importButton.onclick=()=>picker.click()
picker.onchange=()=>{
  const file=picker.files[0]
  picker.value=''
  if(!file||locked)return
  $('#importError').textContent=''
  importButton.disabled=true
  importButton.textContent='Reading file...'
  function finish({sheets,error}){
    worker?.terminate()
    worker=null
    if(locked)return
    importButton.disabled=false
    importButton.textContent='Import Excel / CSV'
    if(error){
      $('#importError').textContent=error
      return
    }
    revision++
    clearTimeout(timer)
    busy=refresh.disabled=false
    localSheets=sheets
    $('#livePicker').hidden=true
    $('#sheetNote').textContent=''
    worksheet.replaceChildren(...sheets.map((sheet,i)=>new Option(sheet.name,i)))
    worksheet.hidden=sheets.length===1
    $('#filename').textContent=file.name
    $('#local').hidden=false
    $('#source').textContent='Local file'
    refresh.hidden=true
    $('#state').className=''
    $('#state').textContent='Imported'
    $('#error').textContent=''
    showSheet()
  }
  try{
    worker=new Worker('/import-worker.js')
    worker.onmessage=event=>finish(event.data)
    worker.onerror=()=>finish({error:'File import failed. Check the file and try again.'})
    worker.postMessage(file)
  }catch{finish({error:'The browser could not start the file reader.'})}
}
$('#live').onclick=()=>{
  revision++
  localSheets=null
  previous=undefined
  rows=[]
  worksheet.replaceChildren()
  $('#filename').textContent=$('#importError').textContent=$('#last').textContent=$('#scope').textContent=''
  $('#local').hidden=true
  $('#livePicker').hidden=!liveSheet.options.length
  $('#source').textContent='Google Sheets'
  refresh.hidden=false
  failures=0
  reset.click()
  content.textContent='Loading Google Sheets...'
  sync()
}
async function sync(){
  if(busy||locked||localSheets)return
  const requestRevision=revision
  clearTimeout(timer)
  busy=refresh.disabled=true
  const started=Date.now()
  $('#state').textContent='Syncing\u2026'
  try{
    const query=liveId?'?sheet='+encodeURIComponent(liveId):''
    const response=await fetch('/api/records'+query,{cache:'no-store',signal:AbortSignal.timeout(12000)})
    if(locked||revision!==requestRevision)return
    if(response.status===401){locked=true;location.replace('/');return}
    if(response.status===429)failures=Math.max(3,failures)
    const data=await response.json()
    if(locked||revision!==requestRevision)return
    if(!response.ok)throw Error(data.error)
    const changed=liveId!==data.selected
    updateWorksheets(data)
    const serialized=JSON.stringify([liveId,data.rows,data.missing,data.ambiguous])
    if(serialized!==previous){
      previous=serialized
      display(data,changed)
    }
    failures=0
    $('#last').textContent='Last synced \u00b7 '+new Date(data.syncedAt).toLocaleString()+' \u00b7 Checks every 5 seconds'
    $('#error').textContent=''
    $('#state').className=''
    $('#state').textContent='Connected'
  }catch(error){
    if(locked||revision!==requestRevision)return
    failures++
    $('#state').textContent='Disconnected'
    $('#state').className='bad'
    $('#error').textContent=(error.message||'Connection failed.')+' Retrying automatically.'
    if(!previous)content.textContent='Waiting for Google Sheets\u2026'
  }finally{
    if(revision!==requestRevision)return
    busy=refresh.disabled=false
    if(!locked)timer=setTimeout(sync,failures?Math.min(60000,5000*2**(failures-1)):Math.max(500,5000-(Date.now()-started)))
  }
}
refresh.onclick=sync
async function lock(){
  locked=true
  stopExport()
  worker?.terminate()
  clearTimeout(timer)
  document.body.replaceChildren(node('p','Locking\u2026'))
  try{
    const response=await fetch('/api/records?action=logout',{method:'POST',signal:AbortSignal.timeout(8000)})
    if(!response.ok)throw Error()
    location.replace('/')
  }catch{
    const retry=node('button','Retry lock')
    retry.onclick=lock
    document.body.replaceChildren(node('p','Could not end the session. Clear site cookies or retry.'),retry)
  }
}
$('#lock').onclick=lock
window.addEventListener('pagehide',()=>{locked=true;clearTimeout(timer);document.body.replaceChildren()})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
render()
sync()
