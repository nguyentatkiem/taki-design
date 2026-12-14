import {useEffect,useRef,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {coverCrop} from '../canvas/cover'
import {preparePhoto} from '../io/upload'
import {GRIDS} from '../panels/collage'
import {makeImage} from '../doc/factory'
import {newId} from '../doc/design'
import type {Asset,ImageElement} from '../doc/types'

export const gridNames=['Hai ảnh dọc','Hai ảnh ngang','Bốn ô vuông','Một lớn hai nhỏ','Một trên ba dưới','Ba cột']
type Rect={x:number;y:number;w:number;h:number}
function cells(layout:number[][],box:Rect,gap:number){
  const gutter=Math.min(gap,...layout.map(c=>Math.min(c[2]*box.w,c[3]*box.h)/2))
  return layout.map(([x,y,w,h])=>{
    const left=x>0?gutter/2:0,top=y>0?gutter/2:0
    const right=x+w<.999?gutter/2:0,bottom=y+h<.999?gutter/2:0
    return {x:box.x+x*box.w+left,y:box.y+y*box.h+top,w:w*box.w-left-right,h:h*box.h-top-bottom}
  })
}
function positions(photos:ImageElement[]){
  const x=Math.min(...photos.map(p=>p.x)),y=Math.min(...photos.map(p=>p.y))
  return {x,y,w:Math.max(...photos.map(p=>p.x+p.w))-x,h:Math.max(...photos.map(p=>p.y+p.h))-y}
}
function dividers(photos:ImageElement[]){
  const list:{axis:'x'|'y';before:number[];after:number[];boundary:number;min:number;max:number}[]=[]
  for(const axis of ['x','y'] as const){
    const dim=axis==='x'?'w':'h',other=axis==='x'?'y':'x',od=axis==='x'?'h':'w'
    for(const a of photos){
      const edge=a[axis]+a[dim]
      const b=photos.filter(b=>b!==a&&b[axis]>=edge-1&&Math.min(a[other]+a[od],b[other]+b[od])-Math.max(a[other],b[other])>1).sort((b,c)=>b[axis]-c[axis])[0]
      if(!b||b[axis]-edge>92)continue
      const boundary=(edge+b[axis])/2
      if(list.some(d=>d.axis===axis&&Math.abs(d.boundary-boundary)<1))continue
      const before=photos.map((p,i)=>Math.abs(p[axis]+p[dim]-edge)<1?i:-1).filter(i=>i>=0)
      const after=photos.map((p,i)=>Math.abs(p[axis]-b[axis])<1?i:-1).filter(i=>i>=0)
      const min=Math.ceil(boundary-Math.min(...before.map(i=>photos[i][dim]))+16)
      const max=Math.floor(boundary+Math.min(...after.map(i=>photos[i][dim]))-16)
      if(min<boundary&&max>boundary)list.push({axis,before,after,boundary,min,max})
    }
  }
  return list
}
export function CollageAlbum({photos,gap}:{photos:ImageElement[];gap:number}){
  const editor=useEditor()
  const job=useRef<AbortController|null>(null)
  const [done,setDone]=useState(0)
  useEffect(()=>()=>job.current?.abort(),[])
  const [layout,choose]=useState(2),[files,setFiles]=useState<File[]>([]),[busy,wait]=useState(false),[message,tell]=useState('')
  const dragging=useRef<number|null>(null),target=GRIDS[layout]
  const columns=photos.length>1&&!!photos[0].groupId&&photos.every(p=>p.rotation===0)&&photos.every(p=>p.groupId===photos[0].groupId)
  function accept(input:File[]){
    if(input.length>100){tell('Chọn tối đa 100 ảnh mỗi lần.');return}
    setFiles(input);tell('')
  }
  function reorder(index:number){
    const from=dragging.current;dragging.current=null
    if(from===null||from===index)return
    setFiles(previous=>{const next=[...previous];const [file]=next.splice(from,1);next.splice(index,0,file);return next})
  }
  async function create(){
    if(!files.length||busy)return
    const after=editor.state.activePageId
    const {width:w,height:h}=editor.s.meta
    const controller=new AbortController();job.current=controller;setDone(0)
    wait(true);tell('')
    try{
      const assets:Asset[]=[]
      for(const file of files){controller.signal.throwIfAborted();assets.push(await preparePhoto(file));setDone(assets.length)}
      controller.signal.throwIfAborted()
      if(editor.state.activePageId!==after||!after||!editor.s.pages[after])throw Error('Trang đang mở đã thay đổi.')
      const sheets=Math.ceil(assets.length/target.length)
      let first=''
      editor.doc.undo.stopCapturing()
      editor.doc.transact(()=>{
        const start=editor.s.pageOrder.indexOf(after)+1
        for(let i=0;i<sheets;i++){
          const group=assets.slice(i*target.length,(i+1)*target.length)
          const grid=group.length===target.length?target:group.length===1?[[0,0,1,1]]:GRIDS.find(g=>g.length===group.length)!
          const rectangles=cells(grid,{x:0,y:0,w,h},gap)
          const id=editor.doc.addPage({name:'Album · '+(i+1)},start+i)
          if(!first)first=id
          const groupId=newId()
          group.forEach((asset,index)=>{
            editor.doc.addAsset(asset)
            const rect=rectangles[index]
            editor.doc.addElement(id,makeImage({...rect,groupId,name:asset.name,assetId:asset.id,crop:coverCrop(asset.width,asset.height,rect.w,rect.h)}))
          })
        }
      })
      editor.doc.undo.stopCapturing()
      editor.setActivePage(first)
      editor.select(editor.s.pages[first].elementIds,{expandGroups:false})
      setFiles([]);tell('Đã thêm '+sheets+' trang.')
    }catch(e){tell(controller.signal.aborted?'Đã hủy tạo album.':(e as Error).message)}finally{job.current=null;wait(false)}
  }
  function rearrange(rectangles:Rect[],sources=photos,continuous=false){
    if(!continuous)editor.doc.undo.stopCapturing()
    editor.doc.transact(()=>photos.forEach((p,i)=>{
      const image=sources[i],rect=rectangles[i],asset=editor.doc.getAsset(image.assetId)
      editor.doc.updateElement(p.id,{...rect,assetId:image.assetId,name:image.name,crop:asset?coverCrop(asset.width,asset.height,rect.w,rect.h):image.crop})
    }))
    if(!continuous)editor.doc.undo.stopCapturing()
  }
  const [picked,setPicked]=useState<number|null>(null)
  return <>{busy&&<div role="status">Đang đọc ảnh {done}/{files.length} <button onClick={()=>job.current?.abort()}>Hủy tạo album</button></div>}<fieldset disabled={busy} className="album-tools"><legend>Album nhiều trang</legend>
    <label>Bố cục album<select value={layout} onChange={e=>choose(+e.target.value)}>{gridNames.map((n,i)=><option key={n} value={i}>{n}</option>)}</select></label>
    <label onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy)accept(Array.from(e.dataTransfer.files))}}>Chọn hoặc thả ảnh cho album<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={e=>{accept(Array.from(e.target.files??[]));e.target.value=''}}/></label>
    {files.length>0&&<><ol>{files.map((f,i)=><li key={i} draggable onDragStart={()=>{dragging.current=i}} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();reorder(i)}}>{f.name} <button disabled={!i} aria-label={'Đưa ảnh '+(i+1)+' lên trước'} onClick={()=>{dragging.current=i;reorder(i-1)}}>↑</button></li>)}</ol>
    <button onClick={create}>Tạo {Math.ceil(files.length/target.length)} trang album</button></>}
    {columns&&<><button disabled={target.length!==photos.length} onClick={()=>rearrange(cells(target,positions(photos),gap))}>Đổi bố cục nhóm đang chọn</button>
      {dividers(photos).map((d,i)=><label key={d.axis+d.before.join('-')}>Đường chia {d.axis==='x'?'dọc':'ngang'} {i+1}
        <input type="range" min={d.min} max={d.max} value={Math.round(d.boundary)} onPointerDown={()=>editor.doc.undo.stopCapturing()} onPointerUp={()=>editor.doc.undo.stopCapturing()} onBlur={()=>editor.doc.undo.stopCapturing()} onChange={e=>{
          const shift=+e.target.value-d.boundary,dim=d.axis==='x'?'w':'h'
          rearrange(photos.map((p,j)=>{
            const rect={x:p.x,y:p.y,w:p.w,h:p.h}
            if(d.before.includes(j))rect[dim]+=shift
            if(d.after.includes(j)){rect[d.axis]+=shift;rect[dim]-=shift}
            return rect
          }),photos,true)
        }}/></label>)}
      <small>Chọn hai ô hoặc kéo một ô sang ô kia để đổi ảnh.</small>
      <div>{photos.map((p,i)=><button key={p.id} draggable aria-pressed={picked===i} onDragStart={()=>setPicked(i)} onDragOver={e=>e.preventDefault()}
        onDrop={e=>{e.preventDefault();swap(i)}} onClick={()=>swap(i)}>Ô {i+1}</button>)}</div></>}
    {message&&<p role="status">{message}</p>}
  </fieldset></>
  function swap(i:number){
    if(picked===null||picked>=photos.length){setPicked(i);return}
    if(i!==picked){
      const order=[...photos];[order[i],order[picked]]=[order[picked],order[i]]
      rearrange(photos.map(({x,y,w,h})=>({x,y,w,h})),order)
    }
    setPicked(null)
  }
}
