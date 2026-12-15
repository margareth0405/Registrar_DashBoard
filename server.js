import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import records from './api/records.js'

const assets = new Map([
  ['/','public/index.html'],['/style.css','public/style.css'],
  ['/chart.js','node_modules/chart.js/dist/chart.umd.min.js'],
  ['/import-worker.js','public/import-worker.js'],['/import-data.js','public/import-data.js'],
  ['/xlsx.js','node_modules/@e965/xlsx/dist/xlsx.full.min.js'],
  ['/csv.js','node_modules/papaparse/papaparse.min.js'],
  ['/search-filter.js','public/search-filter.js'],
  ['/theme.js','public/theme.js'],
  ['/app.js','public/app.js'],['/analytics.js','public/analytics.js']
])
const port = Number(process.env.PORT || 3000)
createServer((req,res) => {
  if (req.url.split('?')[0] === '/api/records') return records(req,res)
  if (assets.has(req.url)) {
    const mime=req.url==='/'?'text/html':req.url.endsWith('.css')?'text/css':'text/javascript'
    res.setHeader('Content-Type',mime+'; charset=utf-8')
    return res.end(readFileSync(new URL(assets.get(req.url), import.meta.url)))
  }
  res.writeHead(404).end()
}).listen(port,'127.0.0.1',async function () {
  const url = 'http://127.0.0.1:'+this.address().port
  console.log(url)
  try {
    const response = await fetch(url+'/api/records', {
      headers: {Authorization:'Bearer '+(process.env.DIRECTORY_PASSWORD || '')},
      redirect:'error',
      signal:AbortSignal.timeout(12000)
    })
    const data = await response.json()
    console.log(response.ok ? 'Connected to Google Sheets.' : data.error)
  } catch {
    console.warn('Startup check failed. Sign in on the site to retry.')
  }
})
