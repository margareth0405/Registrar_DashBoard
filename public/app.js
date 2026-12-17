import {worksheetViews,months,dateFilters,fields,prepare,select,filterFields,modes,sexes,statuses,key,count,percent,training,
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
let previous,locked=false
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
const choicesByField={}
for(const [index,name] of pages.entries()){
  const tab=node('button',name)
  tab.onclick=()=>{page=index;render();window.scrollTo(0,0)}
  $('nav').append(tab)
}
const reset=node('button','Reset filters')
const shownMonths={start:new Set(),graduation:new Set()}
const shownYears={start:new Set(),graduation:new Set()}
// Keep the exact source chart when several charts share a filter.
const chartOrder=new Map()
function rememberChart(field,title,active){
  chartOrder.delete(field)
  if(title&&active)chartOrder.set(field,title)
}
function arrangeCharts(reveal){
  const grids=[...content.querySelectorAll('.grid')]
  const cards=grids.flatMap(grid=>[...grid.children])
  const promoted=[]
  for(const [field,title] of [...chartOrder].reverse()){
    const card=cards.find(el=>el.dataset.chart===title)||
      cards.find(el=>el.dataset.field===field)
    if(!card||promoted.includes(card))continue
    promoted.push(card)
    card.classList.add('filtered-chart')
    const note=node('div','','filter-note')
    note.append(node('strong','Filtered'))
    const period=card.dataset.period
    const source=period?period+'Month':field
    const values=selectedValues(filters[source])
    if(period)for(const month of shownMonths[period])values.add(month)
    const names=choicesByField[source].choices.filter(o=>values.has(o.value)).map(o=>o.text)
    if(period)names.push(...shownYears[period])
    const detail=node('span',names.slice(0,3).join(', ')+(names.length>3?' +'+(names.length-3)+' more':''))
    detail.title=names.join(', ')
    note.append(detail)
    function addRemove(label,clear){
      const button=node('button',label,'remove-filter')
      button.setAttribute('aria-label',label+' for '+card.dataset.chart)
      button.onclick=()=>{
        clear()
        render()
        const restored=[...content.querySelectorAll('article')].find(el=>el.dataset.chart===card.dataset.chart)
        restored?.querySelector('summary')?.focus({preventScroll:true})
      }
      note.append(button)
    }
    if(!period||chartOrder.has(source)){
      addRemove(period?'Remove month filter':'Remove filter',()=>{
        filters[source]=''
        chartOrder.delete(source)
      })
    }
    if(period){
      for(const [selection,label] of [[shownMonths[period],'Clear chart months'],[shownYears[period],'Clear chart years']]){
        if(selection.size)addRemove(label,()=>{
          selection.clear()
          if(!shownMonths[period].size&&!shownYears[period].size)chartOrder.delete(period)
        })
      }
    }
    card.prepend(note)
  }
  if(!promoted.length){
    if(reveal&&!cards.length)$('#activeFilters').scrollIntoView({block:'nearest'})
    return
  }
  // Preserve the number of charts in each section of Overview.
  const ordered=[...promoted,...cards.filter(card=>!promoted.includes(card))]
  const sizes=grids.map(grid=>grid.childElementCount)
  for(const [i,grid] of grids.entries()){
    const count=sizes[i]
    const section=ordered.splice(0,count)
    section.forEach((card,index)=>{
      if(grid.children[index]!==card)grid.insertBefore(card,grid.children[index]||null)
    })
  }
  if(reveal&&promoted[0].dataset.chart===reveal){
    promoted[0].scrollIntoView({block:'start'})
  }
}
function clearFilters(){
  chartOrder.clear()
  for(const selection of Object.values(shownYears))selection.clear()
  for(const field in filters) filters[field]=''
  for(const selection of Object.values(shownMonths))selection.clear()
}
reset.onclick=()=>{
  clearFilters()
  options()
  render()
}
$('.filter-footer').append(reset)
function selectedValues(value){
  return new Set(value instanceof Set?value:value?[value]:[])
}
function options(){
  for(const field of Object.keys(filters)){
    const previous=choicesByField[field]?.choices||[]
    let allText,choices
    if(field.endsWith('Month')){
      allText='All months'
      choices=months.map((text,i)=>({text,value:String(i+1)}))
    }else if(field.endsWith('Year')){
      allText='All years'
      choices=[...new Set(rows.map(r=>r[field]).filter(Boolean))].sort().reverse().map(value=>({text:value,value}))
    }else{
      const [all,...values]=fixed[field]||['All',...new Set(rows.map(r=>r[field]).filter(Boolean).sort((a,b)=>a.localeCompare(b)))]
      allText=all
      choices=values.map(text=>({text,value:filterFields.includes(field)?key(text):text}))
      if(field==='method')choices.unshift({text:all,value:''})
    }
    for(const value of selectedValues(filters[field])){
      if(!choices.some(o=>o.value===value))choices.push(previous.find(o=>o.value===value)||{text:value,value})
    }
    choicesByField[field]={allText,choices}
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
function applyFilter(field,value,title){
  filters[field]=filters[field]===value?'':value
  if(field==='completion'&&filters.completion==='Other enrolled'&&filters.population==='Graduated'){
    filters.population=''
  }
  rememberChart(field,title,filters[field])
  render(title)
}
function showFilters(){
  const active=$('#activeFilters')
  active.replaceChildren()
  for(const [field,value] of Object.entries(filters)){
    if(!value)continue
    const text=value instanceof Set?labels[field]+' \u00b7 '+value.size+' selected':labels[field]+' \u00b7 '+choicesByField[field].choices.find(o=>o.value===value)?.text
    const chip=node('button',text+' \u00d7')
    chip.setAttribute('aria-label','Remove filter '+text)
    chip.onclick=()=>applyFilter(field,value)
    active.append(chip)
  }
}
function filterMenu(field,id=field,title){
  const {allText,choices}=choicesByField[field]
  const selection=selectedValues(filters[field])
  const menu=choiceMenu(id,labels[field],allText,choices,selection,()=>{
    filters[field]=selection.size>1?selection:[...selection][0]||''
    rememberChart(field,title,filters[field])
    if(field==='completion'&&filters.completion==='Other enrolled'&&filters.population==='Graduated')filters.population=''
  },'selected',field==='method')
  if(dateFilters.includes(field))return menu
  const wrapper=node('div','','category-picker')
  wrapper.append(node('span',labels[field]),menu)
  return wrapper
}
function ring(grid,title,items,choose,centerText,caption,field){
  const total=items.reduce((sum,item)=>sum+item.n,0)
  if(!total)return
  const el=node('article','','box')
  el.dataset.chart=title
  if(field)el.dataset.field=field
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
  if(field)heading.append(filterMenu(field,field+'-'+key(title).replaceAll(' ','-'),title))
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
  ring(grid,title,items,item=>applyFilter(field,key(item.label),title),undefined,overlap?'memberships':unit,field)
  if(overlap)grid.lastElementChild.append(node('p','Percentages count each trainee once per category.'))
}
document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.month-menu[open]')){
    if(!menu.contains(event.target))menu.open=false
  }
})
function choiceMenu(id,title,allText,choices,selection,commit,plural='selected',single=false){
  const menu=node('details','','month-menu')
  const caption=selection.size===0?allText:selection.size===1?
    choices.find(o=>selection.has(o.value))?.text:selection.size+' '+plural
  const summary=node('summary')
  summary.append(node('span',caption))
  summary.id=id
  summary.setAttribute('aria-label',title+' \u00b7 '+caption)
  const panel=node('div','','month-panel')
  const all=node('button',allText)
  if(!single)panel.append(all)
  const checks=[]
  const search=node('input')
  search.type='search'
  search.placeholder='Search '+title.toLowerCase()
  search.setAttribute('aria-label',search.placeholder)
  if(plural==='selected'&&choices.length>3)panel.append(search)
  choices.forEach(({text:name,value})=>{
    const label=node('label',name)
    const check=node('input')
    check.type=single?'radio':'checkbox'
    if(single)check.name=id
    check.value=value
    check.checked=selection.has(value)||(single&&!selection.size&&!value)
    label.prepend(check)
    checks.push(check)
    panel.append(label)
  })
  search.oninput=()=>{
    for(const check of checks)check.parentElement.hidden=!key(check.parentElement.textContent).includes(key(search.value))
  }
  menu.ontoggle=()=>{
    search.value=""
    search.oninput()
    if(menu.open)for(const check of checks)check.checked=selection.has(check.value)||(single&&!selection.size&&!check.value)
  }
  menu.onkeydown=event=>{
    if(event.key==='Escape'){menu.open=false;summary.focus()}
  }
  const apply=node('button','Apply')
  all.onclick=apply.onclick=event=>{
    selection.clear()
    if(event.currentTarget===apply)for(const check of checks)if(check.checked)selection.add(check.value)
    commit()
    render(menu.closest('article')?.dataset.chart)
    document.getElementById(summary.id)?.focus({preventScroll:true})
  }
  panel.append(apply)
  menu.append(summary,panel)
  return menu
}
function monthRing(grid,list,period,title){
  const field=period+'Month'
  const yearField=period+'Year'
  const years=[...new Set(list.map(row=>row[yearField]).filter(Boolean))].sort().reverse()
  if(!years.length)return
  const chosenYears=shownYears[period]
  const records=chosenYears.size?list.filter(row=>chosenYears.has(row[yearField])):list
  const {items,overlap}=distribution(records,field,unique)
  items.sort((a,b)=>Number(a.label)-Number(b.label))
  const heading=title
  const selection=shownMonths[period]
  const visible=items.filter(item=>!selection.size||selection.has(item.label))
  if(visible.length){
    ring(grid,heading,visible.map(item=>({...item,value:item.label,colorIndex:Number(item.label)-1,label:months[Number(item.label)-1]})),
      item=>applyFilter(field,item.value,title),undefined,overlap?'memberships':unit)
    if(overlap)grid.lastElementChild.append(node('p','Each trainee counts once per month.'))
  }else{
    const empty=node('article','','box')
    const header=node('div','','chart-heading')
    header.append(node('h2',heading))
    empty.append(header,node('p','No records for this selection. Try another month or year.'))
    grid.append(empty)
  }
  grid.lastElementChild.dataset.chart=title
  grid.lastElementChild.dataset.period=period
  const rememberPeriod=()=>rememberChart(period,title,selection.size||chosenYears.size)
  const picker=node('div','','month-picker')
  picker.setAttribute('role','group')
  picker.setAttribute('aria-label',title+' — months to show')
  const choices=months.map((text,i)=>({text,value:String(i+1)}))
    .filter(o=>selection.has(o.value)||items.some(item=>item.label===o.value))
  const menu=choiceMenu(period+'-months',title,'All months',choices,selection,rememberPeriod,'months')
  const yearChoices=[...new Set([...years,...chosenYears])].sort().reverse().map(value=>({value,text:value}))
  const yearMenu=choiceMenu(period+'-chart-year',title+' year','All years',yearChoices,chosenYears,rememberPeriod,'years')
  picker.append(menu,yearMenu)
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
  ],item=>applyFilter('completion',item.value,'Graduation rate'),t.rate+'%','of enrolled','completion')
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
  exportSnapshot={filtered:exportView,all:rows,columns:Object.keys(fields).filter(available)}
  $('#exportSource').textContent=$('#filename').textContent+' / '+worksheet.selectedOptions[0].textContent
  exportScope.options[0].textContent='Current view ('+exportView.length+')'
  exportScope.options[0].disabled=!exportView.length
  exportScope.options[1].textContent='Entire worksheet'+' ('+rows.length+')'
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
    exportWorker=new Worker(workerURL)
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
function render(reveal){
  if(locked)return
  charts.forEach(c=>c.destroy())
  charts=[]
  content.replaceChildren()
  $('h1').textContent=pages[page]
  Array.from($('nav').children).forEach((b,i)=>{
    b.classList.toggle('active',i===page)
    b.setAttribute('aria-pressed',String(i===page))
  })
  for(const period of ['start','graduation']){
    const group=$('#'+period+'Period')
    group.replaceChildren(group.querySelector('legend'),filterMenu(period+'Month'),filterMenu(period+'Year'))
  }
  $('#filters').replaceChildren(filterMenu('population'),filterMenu('method'))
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
  if(previous===undefined){
    content.textContent='Select Import to open an Excel or CSV file. Records stay in this browser tab.'
    return
  }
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
  arrangeCharts(reveal)
  if(!content.textContent)content.append(node('p','No data for this selection. Try another period or reset the filters.','box empty-view'))
}
const picker=$('#file'), importButton=$('#import'), worksheet=$('#worksheet')
let localSheets=null,worker=null
function display(data,resetFilters=false){
  if(resetFilters)clearFilters()
  unavailable=new Set([...data.missing,...data.ambiguous])
  rows=prepare(data.rows)
  options()
  render()
}
function showSheet(){
  const sheet=localSheets[worksheet.selectedIndex]
  previous=live?'google':'local'
  display(sheet,true)
  if(live){showSync();return}
  $('#last').textContent=sheet.rows.length+(sheet.rows.length===1?' record':' records')+' loaded in this tab. Reloading clears the file.'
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
    live=false
    refresh.disabled=false
    refresh.textContent='Use Google Sheets'
    $('#clearFile').textContent='Clear file'
    localSheets=sheets
    worksheet.replaceChildren(...sheets.map((sheet,i)=>new Option(sheet.name,i)))
    worksheet.hidden=sheets.length===1
    $('#filename').textContent=file.name
    $('#local').hidden=false
    $('#source').textContent='Local file'
    $('#state').className=''
    $('#state').textContent='Imported'
    $('#error').textContent=''
    showSheet()
  }
  try{
    worker=new Worker(workerURL)
    worker.onmessage=event=>finish(event.data)
    worker.onerror=()=>finish({error:'File import failed. Check the file and try again.'})
    worker.postMessage(file)
  }catch{finish({error:'The browser could not start the file reader.'})}
}
$('#clearFile').onclick=()=>{
  live=false
  refresh.disabled=false
  refresh.textContent='Use Google Sheets'
  localSheets=null
  previous=undefined
  rows=[]
  worksheet.replaceChildren()
  $('#filename').textContent=$('#importError').textContent=$('#last').textContent=$('#scope').textContent=''
  $('#local').hidden=true
  $('#source').textContent='Local files'
  $('#state').textContent='Ready to import'
  display({missing:[],ambiguous:[],rows:[]},true)
}
const refresh=$('#refresh')
let live=!!liveToken,syncedAt,skipped=[]
function showSync(){
  const sheet=localSheets[worksheet.selectedIndex]
  const notes=[]
  if(sheet.partial?.length)notes.push('Unavailable on some tabs: '+sheet.partial.join(', '))
  if(skipped.length)notes.push('Skipped tabs without recognized headers: '+skipped.join(', '))
  $('#last').textContent=rows.length+' records | Last synced '+new Date(syncedAt).toLocaleTimeString()+' | Refreshes every minute'+notes.map(n=>' | '+n).join('')
}
async function sync(){
  if(locked||refresh.disabled||exportDialog.open)return
  const original=localSheets
  refresh.disabled=true
  $('#state').textContent='Reading Google Sheets...'
  try{
    const response=await fetch('/records',{headers:{Authorization:'Bearer '+liveToken},redirect:'error',signal:AbortSignal.timeout(45000)})
    if(!response.ok)throw Error()
    const data=await response.json()
    if(locked||original!==localSheets)return
    const current=live&&localSheets?.[worksheet.selectedIndex]?.id
    const views=worksheetViews(data.sheets)
    const active=views.find(s=>s.id===current)||views[0]
    skipped=data.skipped||[]
    live=true
    previous='google'
    localSheets=views
    syncedAt=data.syncedAt
    worksheet.replaceChildren(...localSheets.map(s=>new Option(s.name,s.id)))
    worksheet.value=active.id
    worksheet.hidden=localSheets.length===1
    $('#local').hidden=false
    $('#clearFile').textContent='Disconnect'
    $('#filename').textContent=$('#source').textContent='Google Sheets'
    refresh.textContent='Refresh Sheets'
    display(active,current!==active.id)
    showSync()
    $('#state').textContent=current&&current!==active.id?'Tab unavailable | Showing '+active.name:'Connected'
    $('#importError').textContent=''
  }catch{
    if(!locked&&original===localSheets)$('#state').textContent='Sync failed | '+(rows.length?'Showing previous data':'Check connection and retry')
  }finally{refresh.disabled=false}
}
if(live){
  refresh.hidden=false
  refresh.onclick=sync
  sync()
  setInterval(()=>{if(live)sync()},60000)
}
$('#lock').onclick=()=>location.reload()
window.addEventListener('pagehide',()=>{
  locked=true
  stopExport()
  worker?.terminate()
  document.body.replaceChildren()
})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
render()
