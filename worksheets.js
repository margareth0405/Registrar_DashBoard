import {fields,parseRows,isCatalog,withCatalog} from './public/analytics.js'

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

export function readWorksheets(data){
  if(!Array.isArray(data.sheets))throw Error('Missing sheets')
  const sheets=[], skipped=[]
  for(const sheet of data.sheets){
    const {sheetId,title,hidden,sheetType}=sheet.properties
    if(hidden||sheetType!=='GRID')continue
    const values=(sheet.data?.[0]?.rowData||[]).map(row=>(row.values||[]).map(cellText))
    const parsed=parseRows(values)
    const unavailable=new Set([...parsed.missing,...parsed.ambiguous])
    if(!isCatalog(parsed)&&![fields.uli,fields.start,fields.result].some(field=>!unavailable.has(field))){
      skipped.push(title)
      continue
    }
    sheets.push({id:String(sheetId),name:title,...parsed})
  }
  if(!sheets.length)throw Error("No compatible sheets")
  return {sheets:withCatalog(sheets),skipped}
}
