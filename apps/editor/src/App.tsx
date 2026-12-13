import {beforeRoute} from './taki/save-guard'
import {useEffect,useRef,useState} from 'react'
import { HyCanvas } from './taki/HyCanvas'
import {TeamHome} from './taki/team/Home'
import {TeamEditor} from './taki/team/TeamEditor'
import { Gallery } from './taki/Gallery'
import { EditorScreen } from './editor/EditorScreen'
import { ErrorBoundary } from './ui/ErrorBoundary'
import { openProjectFile } from './taki/files'
export function navigate(path:string){window.location.hash=path}
declare global { interface Window { tavlaDesktop?:{platform:string,saveFile:(name:string, bytes:Uint8Array)=>Promise<boolean>,onOpenFile:(cb:(file:{name:string,bytes:Uint8Array})=>void)=>void} } }
if(window.tavlaDesktop){
 document.documentElement.classList.add('is-desktop','is-'+window.tavlaDesktop.platform)
 window.tavlaDesktop.onOpenFile(async f=>{
  try{const id=await openProjectFile(new File([f.bytes as BlobPart],f.name));if(id)navigate('/d/'+id)}
  catch(e){window.alert(e instanceof Error?e.message:'Không mở được tệp.')}
 })
}
export function App(){
 const [hash,setHash]=useState(location.hash)
 const shown=useRef(hash)
 useEffect(()=>{
   let seq=0
   async function change(){
     const next=location.hash,token=++seq
     try{await beforeRoute();if(token===seq){shown.current=next;setHash(next)}}
     catch{if(token===seq)history.replaceState(null,'',shown.current||'#/home')}
   }
   window.addEventListener('hashchange',change)
   return()=>window.removeEventListener('hashchange',change)
 },[])
 const team=hash.match(/^#\/team\/d\/([\w-]+)$/)?.[1]
 if(team)return <ErrorBoundary key={team}><TeamEditor id={team}/></ErrorBoundary>
 if(hash.split('?')[0]==='#/team')return <ErrorBoundary><TeamHome hash={hash}/></ErrorBoundary>
 if(hash.split('?')[0]==='#/hycanvas')return <ErrorBoundary><HyCanvas/></ErrorBoundary>
 const id=hash.match(/^#\/d\/([\w-]+)$/)?.[1]
 if(id)return <ErrorBoundary key={id}><EditorScreen id={id}/></ErrorBoundary>
 return <ErrorBoundary><Gallery hash={hash}/></ErrorBoundary>
}
export function Loading({label}:{label:string}){return <div className="tk-loading" role="status">{label}</div>}
