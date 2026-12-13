import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import type {DesignDoc} from '../doc/design'
import {pageSvg} from '../export/render'
import './vector-print.css'

const pxPerMm=96/25.4
type Props={doc:DesignDoc;pageIds:string[];bleed:boolean;close:()=>void}

export function VectorPrint({doc,pageIds,bleed,close}:Props) {
  const [snapshot]=useState(()=>doc.toSnapshot())
  const [papers,setPapers]=useState<string[]>([])
  const [progress,setProgress]=useState(0)
  const [ready,setReady]=useState(false)
  const [problem,setProblem]=useState('')
  const back=useRef<HTMLButtonElement>(null)
  const trim=snapshot.meta
  const bleedPx=bleed?3*pxPerMm:0
  const margin=bleed?10*pxPerMm:0
  const width=trim.width+margin*2,height=trim.height+margin*2
  useLayoutEffect(()=>{
    const root=document.getElementById('root')!
    const wasInert=root.inert,oldTitle=document.title,previous=document.activeElement
    root.inert=true
    back.current?.focus()
    document.title=trim.title || 'TAKI DESIGN'
    return ()=>{
      root.inert=wasInert;document.title=oldTitle
      if(previous instanceof HTMLElement && previous.isConnected) previous.focus()
    }
  },[trim.title])
  useEffect(()=>{
    let live=true
    async function prepare(){
      const pages:string[]=[]
      let bytes=0
      for(const id of pageIds){
        if(!live)return
        // Use the editor's same SVG geometry and locally loaded typefaces.
        const svg=await pageSvg(doc,snapshot,id,{embedFonts:false,bleed:bleedPx,idPrefix:'print-'+pages.length+'-'})
        bytes+=svg.length
        if(bytes>190*1024*1024) throw Error('Tài liệu quá lớn để in một lần. Hãy xuất từng trang.')
        pages.push(svg)
        if(live)setProgress(pages.length)
      }
      if(live)setPapers(pages)
    }
    prepare().catch(e=>{if(live)setProblem(e instanceof Error?e.message:'Không chuẩn bị được bản in.')})
    return ()=>{live=false}
  },[doc,snapshot,pageIds,bleedPx])
  useEffect(()=>{
    if(!papers.length) return
    let live=true
    const frame=requestAnimationFrame(()=>{
      // Wait after mounting the SVG so the browser sees every font subset in use.
      void document.fonts.ready.then(()=>{if(live)setReady(true)})
    })
    return ()=>{live=false;cancelAnimationFrame(frame)}
  },[papers])
  const x1=margin,x2=width-margin,y1=margin,y2=height-margin
  const mark=5.5*pxPerMm
  const marks=[x1,x2].map(x=>'M'+x+' 0v'+mark+'M'+x+' '+height+'v-'+mark)
    .concat([y1,y2].map(y=>'M0 '+y+'h'+mark+'M'+width+' '+y+'h-'+mark)).join(' ')
  return createPortal(<dialog open aria-modal="true" aria-label="Bản in PDF vector" className="taki-vector-print"
    onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close()}}}>
    <style>{'@page{size:'+width+'px '+height+'px;margin:0}'}</style>
    <header><button ref={back} onClick={close}>Quay lại xuất tệp</button>
      <div><strong>{trim.title}</strong><span>{pageIds.length} trang · {bleed?'Lề xén 3 mm và dấu cắt':'Khổ thiết kế'}</span></div>
      <button className="tk-primary" disabled={!ready} onClick={()=>window.print()}>In / Lưu PDF</button>
    </header>
    {problem?<p role="alert">{problem}</p>:!papers.length?<p role="status">Đang chuẩn bị {progress} / {pageIds.length} trang…</p>:null}
    {papers.map((svg,i)=><article key={pageIds[i]} aria-label={'Trang in '+(i+1)} style={{width,aspectRatio:width+'/'+height}}>
      {bleed&&<svg className="print-marks" viewBox={'0 0 '+width+' '+height} aria-hidden="true"><path d={marks} fill="none" stroke="black" strokeWidth={1/3}/></svg>}
      <div className="print-art" style={{inset:((margin-bleedPx)/height*100)+'% '+((margin-bleedPx)/width*100)+'%'}}
        dangerouslySetInnerHTML={{__html:svg}}/>
    </article>)}
  </dialog>,document.body)
}
