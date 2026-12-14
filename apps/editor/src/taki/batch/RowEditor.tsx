import {useState} from 'react'
import type {Table} from './data'

export function RowEditor({table,row,onApply}:{table:Table;row:number;onApply:(cells:string[])=>void}) {
  const [cells,setCells]=useState<string[]|null>(null)
  const [error,setError]=useState('')
  if (!cells) return <button onClick={()=>{setCells([...table.rows[row]]);setError('')}}>
    Sửa dữ liệu dòng {table.lines[row]}
  </button>
  return <div className="batch-row-editor">
    <strong>Sửa dòng {table.lines[row]}</strong>
    {table.headers.map((header,i)=><label key={header}>{header}
      <textarea rows={1} aria-label={'Sửa ô '+header} value={cells[i]} onChange={e=>{
        const next=[...cells];next[i]=e.target.value;setCells(next)
      }}/></label>)}
    <button onClick={()=>{
      try {onApply(cells);setCells(null)}
      catch(e){setError((e as Error).message)}
    }}>Áp dụng sửa dòng</button>
    <button onClick={()=>setCells(null)}>Bỏ sửa dòng</button>
    {error&&<p role="alert">{error}</p>}
  </div>
}
