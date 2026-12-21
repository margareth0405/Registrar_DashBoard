import {parseRows,fields,withCatalog} from './analytics.js'

function roster(values){
  // Allow a report title or blank lines before the actual header.
  let best=-1,score=0
  for(let i=0;i<Math.min(50,values.length);i++){
    const {missing,ambiguous}=parseRows([values[i]])
    const hits=Object.keys(fields).length-missing.length-ambiguous.length
    if(hits>score){score=hits;best=i}
    if(hits===Object.keys(fields).length)break
  }
  if(best<0)return null
  const parsed=parseRows(values.slice(best))
  return parsed.rows.length?parsed:null
}

function excelRows(sheet,date1904,XLSX){
  const rows=new Map()
  // Read actual cells only. Formatted blank rows may extend to the bottom of Excel.
  for(const address of Object.keys(sheet)){
    if(address.startsWith('!'))continue
    const cell=sheet[address]
    if(cell.v==null||cell.t==='e'||cell.t==='z')continue
    const {r,c}=XLSX.utils.decode_cell(address)
    if(!rows.has(r))rows.set(r,[])
    let value=cell.w??String(cell.v)
    if(cell.t==='n'&&XLSX.SSF.is_date(cell.z||'')){
      const date=XLSX.SSF.parse_date_code(cell.v,{date1904})
      if(date)value=[date.y,String(date.m).padStart(2,'0'),String(date.d).padStart(2,'0')].join('-')
    }
    rows.get(r)[c]=value
  }
  return [...rows.keys()].sort((a,b)=>a-b).map(r=>rows.get(r))
}

export function readFileData(name,buffer,parser){
  const extension=name.split('.').pop().toLowerCase()
  const sheets=[]
  if(extension==='csv'){
    const bytes=new Uint8Array(buffer)
    const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8'
    let text=new TextDecoder(encoding).decode(buffer)
    if(text.includes('\ufffd'))text=new TextDecoder('windows-1252').decode(buffer)
    const csv=parser.parse(text,{skipEmptyLines:'greedy',delimitersToGuess:[',',';','\t']})
    if(csv.errors.some(error=>error.type==='Quotes'))throw Error('Check the quotation marks in your CSV file.')
    const data=roster(csv.data)
    if(data)sheets.push({name:'CSV',...data})
  }else if(['xlsx','xls','xlsm'].includes(extension)){
    let workbook
    try{
      workbook=parser.read(buffer,{type:'array',cellNF:true,cellHTML:false,cellFormula:false})
    }catch{
      throw Error('Cannot open this workbook. Try an unprotected Excel file or save it as CSV.')
    }
    const date1904=!!workbook.Workbook?.WBProps?.date1904
    for(const [i,title] of workbook.SheetNames.entries()){
      if(workbook.Workbook?.Sheets?.[i]?.Hidden)continue
      const data=roster(excelRows(workbook.Sheets[title],date1904,parser))
      if(data)sheets.push({name:title,...data})
    }
  }else throw Error('Choose an Excel workbook (.xlsx, .xls, .xlsm) or a CSV file.')
  if(!sheets.length)throw Error('No trainee data found. Include column headings such as ULI, Sex or Training Status and at least one data row.')
  return withCatalog(sheets)
}

export function exportRecords(format,records,columns,parser){
  if(!records.length||!columns.length)throw Error('No records to export.')
  const values=[columns.map(field=>fields[field]),
    ...records.map(row=>columns.map(field=>String(row[field]??'')))]
  if(format==='csv'){
    // Quote delimiters and prevent spreadsheet programs interpreting input as formulas.
    const csv=parser.unparse(values,{newline:'\r\n',escapeFormulae:/^[=+@\-\t\r\n]/})
    return new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'})
  }
  const book=parser.utils.book_new()
  const sheet=parser.utils.aoa_to_sheet(values)
  sheet['!cols']=columns.map((_,i)=>({wch:Math.min(56,Math.max(15,...values.slice(0,150).map(row=>row[i].length+3)))}))
  sheet['!autofilter']={ref:sheet['!ref']}
  parser.utils.book_append_sheet(book,sheet,'Sheet1')
  const bytes=parser.write(book,{type:'array',bookType:'xlsx',compression:true})
  return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
