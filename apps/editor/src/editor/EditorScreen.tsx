import {useEffect,useState} from 'react'
import {Editor,EditorContext} from './Editor'
import {watchDocument} from '../taki/save-guard'
import {ProjectBusy} from '../io/document-store'
import {openDesign,duplicateDesign,type OpenDesign} from '../io/designs'
import {Loading} from '../App'
import {Viewport} from '../canvas/Viewport'
import {Rulers} from '../canvas/Rulers'
import {ContextMenu} from '../chrome/ContextMenu'
import {Toast} from '../chrome/Toast'
import {Present} from '../present/Present'
import {StaffWorkspace} from '../taki/StaffEdition'
import {useShortcuts} from './shortcuts'
import {useUI} from './hooks'
import {preloadFonts} from '../fonts/fonts'
import {startAutoVersions} from '../io/versions'
import {EditorHeader} from '../taki/PilotEditor'
import {PilotTools,CanvasBar,ContextTools} from '../taki/Studio'

import {FindReplace} from '../chrome/FindReplace'
import {CommandPalette} from '../chrome/CommandPalette'

export function EditorScreen({id}:{id:string}){
 const [locked,setLocked]=useState(false)
 const [editor,setEditor]=useState<Editor|null>(null),[failure,setFailure]=useState('')
 useEffect(()=>{
  let cancelled=false,session:OpenDesign|null=null,stop:(()=>void)|undefined,unwatch:(()=>void)|undefined
  async function load(){
   session=await openDesign(id)
   if(cancelled){await session?.close();return}
   if(!session)throw Error('Không tìm thấy dự án trên thiết bị này.')
   const e=new Editor(session.doc)
   const fonts=Object.values(e.doc.snapshot.elements).flatMap(el=>el.type==='text'?[el.fontFamily]:[])
   await preloadFonts(fonts)
   if(cancelled)return
   unwatch=watchDocument(session);stop=startAutoVersions(e.doc);setEditor(e);document.title=e.doc.snapshot.meta.title+' · TAKI DESIGN'
  }
  load().catch(e=>{if(!cancelled){setLocked(e instanceof ProjectBusy);setFailure(e instanceof Error?e.message:'Không đọc được dự án.')}})
  return()=>{cancelled=true;stop?.();unwatch?.();void session?.close().catch(console.error)}
 },[id])
 if(failure)return <div className="tk-loading">{failure}{locked&&<button onClick={async()=>{try{const copy=await duplicateDesign(id);if(copy)location.hash='/d/'+copy}catch{setFailure('Không tạo được bản sao.')}}}>Tạo bản sao từ lần đã lưu</button>}<a href="#/projects">Về dự án</a></div>
 if(!editor)return <Loading label="Đang mở thiết kế…"/>
 return <EditorContext.Provider value={editor}>{editor.doc.snapshot.meta.takiStaff?<StaffWorkspace/>:<Layout/>}</EditorContext.Provider>
}
export function Layout({header}:{header?:React.ReactNode}={}){
 useShortcuts()
 const command=useUI(s=>s.commandOpen), find=useUI(s=>s.findOpen)
 const presenting=useUI(s=>s.presenting)
 return <div className="editor tk-editor">{header??<EditorHeader/>}<PilotTools/><main className="workspace">
 <ContextTools/>
 <Rulers/><Viewport/><CanvasBar/></main><ContextMenu/>{command&&<CommandPalette/>}{find&&<FindReplace/>}{presenting&&<Present/>}<Toast/></div>
}
