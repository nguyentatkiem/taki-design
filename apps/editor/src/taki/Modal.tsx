import { useEffect,useRef,type ReactNode } from 'react'

export function Modal({title,onClose,children,wide=false}:{title:string,onClose:()=>void,children:ReactNode,wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const box=ref.current;box?.showModal();return ()=>box?.close()},[])
 return <dialog ref={ref} className={'tk-modal'+(wide?' wide':'')} aria-label={title} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
  <section><header><h2>{title}</h2><button type="button" className="tk-close" aria-label="Đóng" onClick={onClose}>×</button></header>{children}</section>
 </dialog>
}
