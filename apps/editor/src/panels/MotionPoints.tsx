import {useState} from 'react'
import type {Element,MotionPoint} from '../doc/types'
import {motionAt} from '../render/motion'

export function MotionPoints({el,duration,save}:{el:Element;duration:number;save:(points:MotionPoint[])=>void}){
  const points=el.motion??[]
  const [sec,time]=useState(String(Math.min(1,duration)))
  const ms=sec.trim()?Math.round(Number(sec)*1000):NaN
  const item=points.find(p=>p.ms===ms)
  const valid=Number.isFinite(ms)&&ms>=0&&ms<=duration*1000
  const update=(point:MotionPoint)=>save([...points.filter(p=>p.ms!==point.ms),point].sort((a,b)=>a.ms-b.ms))
  return <details><summary>Mốc chuyển động</summary>
    <label>Thời điểm (giây)<input type="number" min={0} max={duration} step=".1" value={sec} onChange={e=>time(e.target.value)}/></label>
    <button disabled={!valid||!!item} onClick={()=>update({...motionAt(points,ms),ms})}>Thêm mốc</button>
    <div>{points.map(p=><button key={p.ms} aria-pressed={ms===p.ms} onClick={()=>time(String(p.ms/1000))}>{p.ms/1000} s</button>)}</div>
    {item&&<>{([['x','Dịch ngang (px)',-15000,15000,1],['y','Dịch dọc (px)',-15000,15000,1],['scale','Tỷ lệ phóng',.05,10,.05],['opacity','Độ hiện',0,1,.05]] as const).map(([key,label,min,max,step])=><label key={key}>{label}<input type="number" min={min} max={max} step={step} key={el.id+ms+key+item[key]} defaultValue={item[key]} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{const v=e.target.valueAsNumber;if(Number.isFinite(v)&&v>=min&&v<=max)update({...item,[key]:v});else e.target.value=String(item[key])}}/></label>)}
    <button onClick={()=>save(points.filter(p=>p.ms!==ms))}>Xóa mốc</button></>}
  </details>
}
