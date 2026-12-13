import type {ChartSeries} from './types'
const palette=['#214ee8','#148168','#cc5532','#8945bf','#447a97','#ab4070']

export function sheetNumber(cell:string){
  let s=cell.trim().replace(/\s/g,'')
  if(!s)return 0
  if(s.includes(','))s=s.replace(/\./g,'').replace(',','.')
  if(!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))return NaN
  return Number(s)
}

export function tableChartData(cells:string[][],previous:ChartSeries[]=[]){
  const [head,...rows]=cells
  if(!head || head.length<2 || !rows.length)return null
  const labels=rows.map(row=>row[0]??'')
  const series=head.slice(1).map((title,i)=>({name:title||'Dãy '+(i+1),
    color:previous[i]?.color??palette[i%palette.length],values:rows.map(row=>sheetNumber(row[i+1]??''))}))
  if(series.some(s=>s.values.some(n=>!Number.isFinite(n))))return null
  return {labels,series}
}
