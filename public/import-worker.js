self.onmessage=async ({data:file})=>{
  try{
    const csv=/\.csv$/i.test(file.name)
    importScripts(csv?'/csv.js':'/xlsx.js')
    const {readFileData}=await import('./import-data.js')
    const sheets=readFileData(file.name,await file.arrayBuffer(),csv?self.Papa:self.XLSX)
    self.postMessage({sheets})
  }catch(error){
    self.postMessage({error:error.message||'Unable to read the selected file.'})
  }
}
