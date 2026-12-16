import {JWT} from 'google-auth-library'
import {createHash, createHmac, timingSafeEqual} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {fields,parseRows} from '../public/analytics.js'

const hash=value=>createHash('sha256').update(value).digest()
const equal=(a,b)=>timingSafeEqual(hash(a),hash(b))
let client,pending,latest,retryAt=0

// Formatted text retains zero-padded ULIs. Google date cells use a serial day
// independent of the displayed date format and the server time zone.
export function cellText(cell){
  const serial=cell.effectiveValue?.numberValue
  if(Number.isFinite(serial) && ['DATE','DATE_TIME'].includes(cell.effectiveFormat?.numberFormat?.type)){
    const date=new Date(Date.UTC(1899,11,30)+Math.floor(serial)*86400000)
    if(Number.isFinite(date.getTime())) return date.toISOString().slice(0,10)
  }
  return cell.formattedValue??''
}
async function readSheet(id,email,key){
  client ??= new JWT({
    email,key:key.replace(/\\n/g,'\n'),
    scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']
  })
  const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id))
  url.searchParams.set('fields','sheets(properties(sheetId,title,hidden,sheetType),data(rowData(values(formattedValue,effectiveValue(numberValue),effectiveFormat(numberFormat(type))))))')
  const {data}=await client.request({url:url.href, timeout:9000,retry:false})
  if(!Array.isArray(data.sheets))throw Error('Missing sheets')
  const sheets=[]
  for(const sheet of data.sheets){
    const {sheetId,title,hidden,sheetType}=sheet.properties
    if(hidden||sheetType!=='GRID')continue
    const values=(sheet.data?.[0]?.rowData||[]).map(row=>(row.values||[]).map(cellText))
    const parsed=parseRows(values)
    const unavailable=new Set([...parsed.missing,...parsed.ambiguous])
    if(![fields.uli,fields.start,fields.result].some(field=>!unavailable.has(field)))continue
    sheets.push({id:String(sheetId),name:title,...parsed})
  }
  latest={sheets,syncedAt:Date.now()}
  return latest
}

export function worksheetView({sheets,syncedAt},requested){
  const worksheets=sheets.map(({id,name})=>({id,name}))
  const active=sheets.find(s=>s.id===requested)||sheets.find(s=>s.name==='Sheet1')||sheets[0]
  if(!active)return {...parseRows([]),worksheets,syncedAt,selected:''}
  if(requested!=='all'){
    const {id,rows,missing,ambiguous}=active
    return {worksheets,syncedAt,selected:id,rows,missing,ambiguous}
  }
  const populated=sheets.filter(s=>s.rows.length)
  const sources=populated.length?populated:sheets
  const missing=[],ambiguous=[],partial=[]
  for(const label of Object.values(fields)){
    const absent=sources.filter(s=>s.missing.includes(label)||s.ambiguous.includes(label))
    if(absent.length===sources.length){
      if(absent.some(s=>s.ambiguous.includes(label)))ambiguous.push(label)
      else missing.push(label)
    }else if(absent.length)partial.push(label)
  }
  return {worksheets,syncedAt,selected:'all',rows:sheets.flatMap(s=>s.rows),missing,ambiguous,partial}
}

export default async function records(req,res){
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Type','application/json')
  res.setHeader('X-Content-Type-Options','nosniff')
  const send=(code,data)=>res.writeHead(code).end(JSON.stringify(data))
  const {DIRECTORY_PASSWORD:password,GOOGLE_CLIENT_EMAIL:email,GOOGLE_PRIVATE_KEY:key}=process.env
  const id=process.env.GOOGLE_SHEET_ID||process.env.SPREADSHEET_ID
  if(!password||password.length<8) return send(503,{error:'Configure the directory password on the server.'})
  const action=new URL(req.url,'http://localhost').searchParams.get('action')
  const sign=expiry=>createHmac('sha256',password).update('directory:'+expiry).digest('hex')
  const token=req.headers.cookie?.match(/(?:^|;\s*)directory=(\d+)\.([a-f0-9]{64})(?:;|$)/)
  const valid=token && Number(token[1])>Date.now() && equal(sign(token[1]),token[2])
  const bearer=equal(req.headers.authorization||'','Bearer '+password)
  const cookie='; Path=/; HttpOnly; SameSite=Strict'+(process.env.VERCEL||req.socket.encrypted?'; Secure':'')
  if(req.method==='POST' && action==='logout'){
    res.setHeader('Set-Cookie','directory=; Max-Age=0'+cookie)
    return send(200,{ok:true})
  }
  if(req.method==='POST' && action==='login'){
    if(!bearer) return send(401,{error:'Incorrect password.'})
    const expiry=Date.now()+8*3600000
    res.setHeader('Set-Cookie','directory='+expiry+'.'+sign(expiry)+cookie)
    return send(200,{ok:true})
  }
  if(req.method!=='GET') return send(405,{error:'Read only.'})
  if(!valid&&!bearer) return send(401,{error:'Sign in to open the directory.'})
  if(action==='dashboard'){
    res.setHeader('Content-Type','text/html; charset=utf-8')
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'")
    return res.end(readFileSync(new URL('../dashboard.html',import.meta.url)))
  }
  if(!id||!email||!key) return send(503,{error:'Missing Google Sheets configuration.'})
  try{
    if(Date.now()<retryAt) return send(429,{error:'Sheets request limit reached. Retrying shortly.'})
    if(!latest||Date.now()-latest.syncedAt>=1000){
      pending ??= readSheet(id,email,key).finally(()=>{pending=undefined})
      await pending
    }
    return send(200,worksheetView(latest,new URL(req.url,'http://localhost').searchParams.get('sheet')))
  }catch(error){
    if(error.response?.status===429){
      retryAt=Date.now()+30000
      return send(429,{error:'Google Sheets request limit reached.'})
    }
    return send(502,{error:'Cannot read Google Sheets. Check the connection, sharing and API credentials.'})
  }
}
