import type {ChartSeries} from './types'
const palette=['#214ee8','#148168','#cc5532','#8945bf','#447a97','#ab4070']

export function sheetNumber(cell:string){
  const text=cell.trim().replace(/\s/g,'')
  if(!text)return 0
  let normalized:string
  // With one separator, keep the decimal convention used in existing projects.
  if (/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text)) {
    normalized=text.replace(',','.')
  } else if (/^[+-]?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(text)) {
    normalized=text.replace(/\./g,'').replace(',','.')
  } else if (/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(text)) {
    normalized=text.replace(/,/g,'')
  } else {
    return NaN
  }
  const value=Number(normalized)
  return Number.isFinite(value)?value:NaN
}

export function tableChartData(cells:string[][],previous:ChartSeries[]=[]){
  const [head,...rows]=cells
  if(!head || head.length<2 || !rows.length || rows.some(row=>row.length>head.length))return null
  const labels=rows.map(row=>row[0]??'')
  const series=head.slice(1).map((title,i)=>({name:title||'Dãy '+(i+1),
    color:previous[i]?.color??palette[i%palette.length],values:rows.map(row=>sheetNumber(row[i+1]??''))}))
  if(series.some(s=>s.values.some(n=>!Number.isFinite(n))))return null
  return {labels,series}
}
