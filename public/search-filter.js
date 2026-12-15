import {key} from './analytics.js'

// A single popup serves all filters. The underlying select owns the applied value.
const list=document.createElement('div')
list.id='filter-options'
list.setAttribute('role','listbox')
list.hidden=true
document.body.append(list)
let active=null,index=-1

function position(){
  if(!active)return
  const rect=active.input.getBoundingClientRect()
  const viewport=window.visualViewport
  const ceiling=viewport?.offsetTop||0
  const floor=ceiling+(viewport?.height||innerHeight)
  const below=floor-rect.bottom-10,above=rect.top-ceiling-10
  const up=below<170&&above>below
  const width=Math.min(innerWidth-24,Math.max(220,rect.width))
  list.style.width=width+'px'
  list.style.left=Math.max(12,Math.min(rect.left,innerWidth-width-12))+'px'
  list.style.maxHeight=Math.max(60,Math.min(270,up?above:below))+'px'
  list.style.top=(up?rect.top-list.offsetHeight-5:rect.bottom+5)+'px'
}
window.addEventListener('resize',position)
window.addEventListener('scroll',position)
window.visualViewport?.addEventListener('resize',position)
window.visualViewport?.addEventListener('scroll',position)

function close(){
  if(!active)return
  const current=active
  active=null
  list.hidden=true
  list.replaceChildren()
  current.input.setAttribute('aria-expanded','false')
  current.input.removeAttribute('aria-activedescendant')
  current.sync()
}
function highlight(next){
  list.children[index]?.classList.remove('highlight')
  index=next
  const option=list.children[index]
  if(!option||!option.id){
    active.input.removeAttribute('aria-activedescendant')
    return
  }
  option.classList.add('highlight')
  active.input.setAttribute('aria-activedescendant',option.id)
  if(option.offsetTop<list.scrollTop)list.scrollTop=option.offsetTop
  if(option.offsetTop+option.offsetHeight>list.scrollTop+list.clientHeight)
    list.scrollTop=option.offsetTop+option.offsetHeight-list.clientHeight
}
function choose(option){
  if(!option?.id||!active)return
  const {select,input}=active
  select.value=option.dataset.value
  close()
  select.dispatchEvent(new Event('change',{bubbles:true}))
  input.select()
}
list.onmousedown=event=>event.preventDefault()
list.onclick=event=>choose(event.target.closest('[role=option]'))
document.addEventListener('pointerdown',event=>{
  if(active&&!list.contains(event.target)&&!active.wrap.contains(event.target))close()
})
function show(control,text=''){
  if(active!==control)close()
  active=control
  const {select,input}=control
  const query=key(text)
  const matches=[]
  let best=-1
  for(const option of select.options){
    const label=key(option.text)
    const month=select.id.endsWith('Month')&&option.value&&/^\d{1,2}$/.test(query)&&Number(query)===Number(option.value)
    if(!month&&!label.includes(query))continue
    if(query?label===query||month:option.selected)best=matches.length
    const item=document.createElement('div')
    item.setAttribute('role','option')
    item.setAttribute('aria-selected',String(option.selected))
    item.id='filter-option-'+matches.length
    item.dataset.value=option.value
    item.textContent=option.text
    matches.push(item)
  }
  list.replaceChildren(...matches)
  if(!matches.length){
    const empty=document.createElement('div')
    empty.setAttribute('role','status')
    empty.textContent='No matches. Try another search.'
    list.append(empty)
  }
  list.setAttribute('aria-label',input.getAttribute('aria-label'))
  list.hidden=false
  input.setAttribute('aria-expanded','true')
  position()
  list.scrollTop=0
  highlight(best>=0?best:matches.length?0:-1)
}

export function searchable(select,label){
  const wrap=document.createElement('span')
  wrap.className='search-filter'
  const input=document.createElement('input')
  input.id=select.id+'-search'
  input.autocomplete='off'
  input.spellcheck=false
  input.setAttribute('role','combobox')
  input.setAttribute('aria-label',label)
  input.setAttribute('aria-autocomplete','list')
  input.setAttribute('aria-controls',list.id)
  input.setAttribute('aria-expanded','false')
  input.setAttribute('aria-describedby','filter-hint')
  select.hidden=true
  select.parentElement.htmlFor=input.id
  wrap.append(input)
  select.after(wrap)
  const control={select,input,wrap,sync(){
    input.disabled=select.disabled
    input.placeholder=select.options[0]?.text||'Search'
    wrap.classList.toggle('selected',!!select.value)
    if(active===control){
      if(select.disabled||select.parentElement.hidden)close()
      else show(control,input.value)
    }else input.value=select.value?select.selectedOptions[0].text:''
  }}
  function openList(){
    input.placeholder=input.value||select.options[0].text
    input.value=''
    show(control)
  }
  input.onclick=()=>{if(active!==control)openList()}
  input.onfocus=()=>input.select()
  input.oninput=()=>show(control,input.value)
  input.onblur=()=>{if(active===control)close()}
  input.onkeydown=event=>{
    if(event.isComposing)return
    const open=active===control
    if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault()
      if(!open)openList()
      else if(index>=0)highlight(Math.max(0,Math.min(list.children.length-1,index+(event.key==='ArrowDown'?1:-1))))
    }else if(event.key==='Enter'){
      event.preventDefault()
      if(open)choose(list.children[index])
      else openList()
    }else if(event.key==='Escape'&&open){
      event.preventDefault()
      close()
    }else if(event.key==='Tab'&&open&&index>=0&&key(input.value)===key(list.children[index].textContent)){
      choose(list.children[index])
    }
  }
  return control
}
