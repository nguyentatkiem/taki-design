import { useRef, useState, type PointerEvent } from 'react'
import { needsReview, type Region, type Scan } from './recognize'

export function Review({scan,label,accept}:{scan:Scan;label:string;accept:(regions:Region[])=>void}) {
  const [regions,setRegions]=useState(scan.regions)
  const [drawing,setDrawing]=useState(false)
  const [start,setStart]=useState<{x:number;y:number}|null>(null)
  const [end,setEnd]=useState<{x:number;y:number}|null>(null)
  const inputs=useRef<(HTMLInputElement|null)[]>([])
  const w=scan.canvas.width,h=scan.canvas.height
  function point(e:PointerEvent<SVGSVGElement>){
    const box=e.currentTarget.getBoundingClientRect()
    return {x:Math.round(w*Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))),
      y:Math.round(h*Math.max(0,Math.min(1,(e.clientY-box.top)/box.height)))}
  }
  function finish(e:PointerEvent<SVGSVGElement>){
    if(!start)return
    const p=point(e)
    const box={x:Math.min(p.x,start.x),y:Math.min(p.y,start.y),w:Math.abs(p.x-start.x),h:Math.abs(p.y-start.y)}
    if(box.w>=4 && box.h>=4){
      setRegions([...regions,{...box,confidence:1,selected:true,words:[],text:''}])
      requestAnimationFrame(()=>inputs.current[regions.length]?.focus())
      setDrawing(false)
    }
    setStart(null);setEnd(null)
  }
  function update(i:number,changes:Partial<Region>){setRegions(prev=>prev.map((r,j)=>j===i?{...r,...changes}:r))}
  const empty=regions.some(r=>r.selected&&!r.text.trim())
  return <><p>{label} · {regions.length} vùng. Sửa nội dung rồi chọn các dòng muốn chuyển thành chữ.</p>
    <div className="ocr-review">
      <div className="ocr-paper">
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{aspectRatio:w+'/'+h,cursor:drawing?'crosshair':undefined}}
          aria-label="Vùng chữ trên ảnh" onPointerDown={e=>{if(!drawing)return;e.currentTarget.setPointerCapture(e.pointerId);setStart(point(e));setEnd(point(e))}}
          onPointerMove={e=>{if(start)setEnd(point(e))}} onPointerUp={finish} onPointerCancel={()=>{setStart(null);setEnd(null)}}>
          <image href={scan.preview} width={w} height={h}/>
          {regions.map((r,i)=><rect key={i} x={r.x} y={r.y} width={r.w} height={r.h}
            stroke={!r.selected?'#777':needsReview(r)?'#bc6c13':'#1756f5'} className="ocr-box"
            onClick={()=>{if(!drawing)inputs.current[i]?.focus()}}/>)}
          {start&&end&&<rect className="ocr-box" stroke="#bc6c13" x={Math.min(start.x,end.x)} y={Math.min(start.y,end.y)} width={Math.abs(start.x-end.x)} height={Math.abs(start.y-end.y)}/>}
        </svg>
        <button type="button" aria-pressed={drawing} onClick={()=>setDrawing(!drawing)}>{drawing?'Hủy khoanh':'Khoanh thêm vùng chữ'}</button>
        {drawing&&<small>Kéo một khung quanh dòng chữ trên ảnh, rồi nhập nội dung.</small>}
      </div>
      <div className="ocr-lines">{!regions.length&&<p>Chưa thấy chữ rõ. Anh có thể khoanh dòng chữ hoặc giữ nguyên ảnh.</p>}
        {regions.map((r,i)=><div className="ocr-line" key={i}>
          <label><input type="checkbox" checked={r.selected} aria-label={'Tách vùng '+(i+1)} onChange={e=>update(i,{selected:e.target.checked})}/>
            Vùng {i+1}{needsReview(r)&&<small> · Cần soát lại</small>}</label>
          <input aria-label={'Nội dung vùng '+(i+1)} ref={node=>{inputs.current[i]=node}} value={r.text}
            onChange={e=>update(i,{text:e.target.value,selected:true})}/>
        </div>)}
      </div>
    </div>
    <div className="ocr-actions"><button onClick={()=>accept([])}>Giữ nguyên ảnh</button>
      <button className="tk-primary" disabled={empty||!regions.some(r=>r.selected)} onClick={()=>accept(regions)}>Áp dụng các vùng đã chọn</button></div>
  </>
}
