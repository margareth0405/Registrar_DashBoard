import {readFileSync} from 'node:fs'
import {randomBytes,pbkdf2Sync,createCipheriv} from 'node:crypto'

export function bundle(liveToken=''){
const password=process.env.DIRECTORY_PASSWORD
if(!password||password.length<8)throw Error('Set DIRECTORY_PASSWORD in .env (minimum 8 characters).')
const read=file=>readFileSync(file,'utf8').trimStart()
const script=code=>'<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>'
const style='<style>'+read('public/style.css')+'</style>'
const base=file=>read(file).replace('<script src="/theme.js"></script>',()=>script(read('public/theme.js')))
  .replace('<link rel="stylesheet" href="/style.css">',()=>style)

// Bundle a classic worker so file URLs need no server or module requests.
const inline=file=>read(file).replace(/^import [^;]*? from '[^']+'\r?\n/gm,'').replace(/^export /gm,'')
const analytics=inline('public/analytics.js')
const worker=[
  read('node_modules/papaparse/papaparse.min.js'),
  read('node_modules/@e965/xlsx/dist/xlsx.full.min.js'),
  '(()=>{',analytics,inline('public/import-data.js'),read('public/import-worker.js'), '})()'
].join('\n;\n')
const app=[
  '(()=>{',analytics,
  'const searchable=(()=>{',inline('public/search-filter.js'),'return searchable})()',
  'const workerURL=URL.createObjectURL(new Blob(['+JSON.stringify(worker)+'],{type:"text/javascript"}))',
  '(()=>{const liveToken='+JSON.stringify(liveToken),inline('public/app.js'),'})()','})()'
].join('\n;\n')
new Function(worker)
new Function(app)
const dashboard=base('dashboard.html')
  .replace('<script src="/chart.js"></script>',()=>script(read('node_modules/chart.js/dist/chart.umd.min.js')))
  .replace('<script type="module" src="/app.js"></script>',()=>script(app))

const salt=randomBytes(16),iv=randomBytes(12)
const key=pbkdf2Sync(password,salt,600000,32,'sha256')
const cipher=createCipheriv('aes-256-gcm',key,iv)
const payload=Buffer.concat([salt,iv,cipher.update(dashboard),cipher.final(),cipher.getAuthTag()])
return base('public/index.html').replace('ENCRYPTED_DASHBOARD',payload.toString('base64'))
}
