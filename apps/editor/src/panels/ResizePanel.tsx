import {SocialSizes} from '../taki/SocialSizes'
import {tidyDesign} from '../canvas/tidy'
import {useMemo,useRef,useState} from 'react'
import {useEditor} from '../editor/Editor'
import {useDoc,useFontsVersion,useUI} from '../editor/hooks'
import {FORMATS} from '../doc/formats'
import {createIndependentDesign,persistDesignNow} from '../io/designs'
import {resizeSnapshot} from '../canvas/resize'
import {validDimensions} from '../taki/browse'
import {RenderContext} from '../render/RenderContext'
import {PageView} from '../render/PageView'
import {Icon} from '../ui/icons'
export {resizeSnapshot} from '../canvas/resize'

const choices = [
  ['ig-square','Bài vuông'], ['ig-post','Bài dọc'], ['story','Story / Reels'],
  ['fb-cover','Bìa Facebook'], ['yt-thumb','Ảnh YouTube'], ['video-hd','Video 16:9'],
  ['slides-43','Slide 4:3'], ['a4','Tài liệu A4'],
].map(([key,label])=>({...FORMATS.find(f=>f.id===key)!,label}))

export default function ResizePanel(){
  const editor=useEditor()
  const meta=useDoc(s=>s.meta)
  const pageId=useUI(s=>s.activePageId)
  const page=useDoc(s=>pageId?s.pages[pageId]:null)
  const elements=useDoc(s=>s.elements)
  const pages=useDoc(s=>s.pageOrder.length)
  const fontsVersion=useFontsVersion()
  const [width,setWidth]=useState(String(meta.width))
  const [height,setHeight]=useState(String(meta.height))
  const [mode,setMode]=useState<'fit'|'smart'>('fit')
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const running=useRef(false)
  const w=Number(width), h=Number(height)
  const valid=validDimensions(w,h)
  const factor=Math.min(250/w,180/h)
  const format=choices.find(f=>f.width===w && f.height===h)
  const unchanged=w===meta.width && h===meta.height
  const preview=useMemo(()=>{
    if(!valid || !page) return
    // Use just the active page while typing, including in 250-page batches.
    return resizeSnapshot({meta,elements:Object.fromEntries(page.elementIds.map(id=>[id,elements[id]])),
      pages:{[page.id]:page}, pageOrder:[page.id]}, w,h,id=>editor.doc.getAsset(id),mode)
  },[editor,elements,page,meta,w,h,mode,valid])

  async function run(copy:boolean){
    if (!valid || running.current || unchanged) return
    running.current=true
    setBusy(true)
    setError('')
    try {
      const doc=editor.doc
      const snapshot=resizeSnapshot(doc.toSnapshot(),w,h,id=>doc.getAsset(id),mode)
      snapshot.meta.formatId=format?.id
      if(copy){
        await persistDesignNow(doc)
        snapshot.meta.title=meta.title.slice(0,132)+' · '+w+' × '+h
        const route=location.hash
        const id=await createIndependentDesign(snapshot,[...doc.assets.values()])
        if(location.hash===route) location.hash='/d/'+id
      }else{
        doc.undo.stopCapturing()
        doc.transact(()=>{
          doc.setMeta({width:w,height:h,formatId:format?.id})
          doc.updateElements(snapshot.elements)
        })
        doc.undo.stopCapturing()
        editor.clearSelection()
        editor.ui.set({pageGuides:{},guides:[]})
        window.dispatchEvent(new Event('tavla:fit'))
        editor.toast('Đã đổi khổ '+pages+' trang')
      }
    }catch{setError('Chưa đổi được kích thước. Hãy kiểm tra dung lượng trống rồi thử lại.')}
    finally{running.current=false;setBusy(false)}
  }
  return <>
    <div className="studio-line"><strong>Áp dụng cho {pages} trang</strong>
      <button onClick={()=>{setWidth(height);setHeight(width)}}><Icon name="shuffle" size={14}/> Đảo chiều</button>
    </div>
    <div className="tk-pair">
      <label>Rộng (px)<input type="number" min={1} max={15000} value={width} onChange={e=>setWidth(e.target.value)}/></label>
      <label>Cao (px)<input type="number" min={1} max={15000} value={height} onChange={e=>setHeight(e.target.value)}/></label>
    </div>
    <div className="studio-options">
      <button aria-pressed={mode==='fit'} onClick={()=>setMode('fit')}>Giữ bố cục</button>
      <button aria-pressed={mode==='smart'} onClick={()=>setMode('smart')}>Tự dàn trang</button>
    </div>
    {page && preview ? <div className="resize-preview">
      <RenderContext.Provider value={{mode:'thumb',idPrefix:'resized-',fontsVersion,
        assetSize:id=>editor.doc.getAsset(id), assetUrl:id=>editor.doc.assetUrl(id)}}>
        <PageView page={page} width={w} height={h} displayWidth={w*factor} displayHeight={h*factor} elements={preview.elements}/>
      </RenderContext.Provider>
    </div> : <p role="alert">Mỗi chiều cần là số nguyên từ 1 đến 15.000 px.</p>}
    {mode==='smart' && <p>Kiểm tra lại chữ và vị trí các lớp khi đổi tỷ lệ khung.</p>}
    {error && <p role="alert">{error}</p>}
    <button className="tk-primary" disabled={!valid || unchanged || busy} onClick={()=>void run(true)}>Tạo bản sao theo khổ mới</button>
    <button className="btn btn-outline" disabled={!valid || unchanged || busy} onClick={()=>void run(false)}>Đổi khổ dự án này</button>
    <button onClick={()=>{tidyDesign(editor);editor.toast('Đã căn cột và điều chỉnh chữ trên các trang')}}>Tự căn bố cục và chữ</button>
    <SocialSizes/>
    <h4>Khổ thông dụng</h4>
    <div className="resize-list">{choices.map(f=>
      <button key={f.id} aria-pressed={format?.id===f.id} onClick={()=>{setWidth(String(f.width));setHeight(String(f.height))}}>
        <i style={{width:18*f.width/Math.max(f.width,f.height),height:18*f.height/Math.max(f.width,f.height)}}/>
        {f.label}<small>{f.width} × {f.height}</small>
      </button>)}</div>
  </>
}
