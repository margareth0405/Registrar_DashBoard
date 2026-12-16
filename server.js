import {JWT} from 'google-auth-library'
import {readWorksheets} from './worksheets.js'

let client,pending,latest,retryAt=0

async function readSheet(id,email,key){
  client ??= new JWT({
    email,key:key.replace(/\\n/g,'\n'),
    scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']
  })
  const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(id))
  url.searchParams.set('fields','sheets(properties(sheetId,title,hidden,sheetType),data(rowData(values(formattedValue,effectiveValue(numberValue),effectiveFormat(numberFormat(type))))))')
  const {data}=await client.request({url:url.href, timeout:30000,retry:false})
  latest={...readWorksheets(data),syncedAt:Date.now()}
  return latest
}

async function records(){
  const {SPREADSHEET_ID:id,GOOGLE_CLIENT_EMAIL:email,GOOGLE_PRIVATE_KEY:key}=process.env
  try{
    if(Date.now()<retryAt) throw Error("Retry later")
    if(!latest||Date.now()-latest.syncedAt>=1000){
      pending ??= readSheet(id,email,key).finally(()=>{pending=undefined})
      await pending
    }
    return latest
  }catch(error){
    if(error.response?.status===429)retryAt=Date.now()+30000
    throw error
  }
}
import {createServer} from 'node:http'
import {randomBytes} from 'node:crypto'
import {bundle} from './bundle.js'

const token=randomBytes(32).toString('hex')
const html=bundle(token)
const host='127.0.0.1:3187'
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  if(req.headers.host!==host||req.method!=='GET')return res.writeHead(403).end()
  if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(html)
  if(req.url!=='/records')return res.writeHead(404).end()
  if(req.headers.authorization!=='Bearer '+token)return res.writeHead(401).end()
  try{
    const data=await records()
    res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(data))
  }catch{res.writeHead(502).end()}
}).listen(3187,'127.0.0.1',()=>console.log('http://'+host))
