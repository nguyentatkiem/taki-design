import {useEffect,useId,useRef,useState} from 'react'
import {Icon} from '../ui/icons'

export function BrowseSearch({value,onChange,onSubmit,suggestions,projects=false,hero=false}:{
  value:string;onChange:(q:string)=>void;onSubmit:(q:string)=>void;suggestions:string[];projects?:boolean;hero?:boolean
}){
  const ref=useRef<HTMLInputElement>(null)
  const [open,setOpen]=useState(false),[active,setActive]=useState(-1)
  const list=useId()
  useEffect(()=>{
    function shortcut(e:KeyboardEvent){
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!e.isComposing&&!document.querySelector('dialog[open]')){
        e.preventDefault();ref.current?.focus();ref.current?.select()
      }
    }
    window.addEventListener('keydown',shortcut)
    return()=>window.removeEventListener('keydown',shortcut)
  },[])
  function choose(q:string){setOpen(false);setActive(-1);onSubmit(q)}
  const show=open&&!projects&&suggestions.length>0
  return <div className={'browse-search'+(hero?' in-hero':'')} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
    <div className="search-inner"><Icon name="search" size={18}/>
      <input ref={ref} type="search" aria-label="Tìm kiếm" role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls={show?list:undefined}
        aria-activedescendant={show&&active>=0?list+active:undefined} placeholder={projects?'Tìm dự án trên thiết bị…':'Tìm mẫu theo chủ đề, phong cách…'}
        value={value} onFocus={()=>setOpen(true)} onChange={e=>{onChange(e.target.value);setOpen(true);setActive(-1)}}
        onKeyDown={e=>{
          if(e.nativeEvent.isComposing || e.nativeEvent.keyCode===229)return
          if(e.key==='Escape'){e.preventDefault();setOpen(false);setActive(-1);return}
          if(e.key==='Enter'){e.preventDefault();choose(show&&active>=0?suggestions[active]:value);return}
          if(!suggestions.length||projects)return
          if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOpen(true);setActive(i=>e.key==='ArrowDown'?Math.min(i+1,suggestions.length-1):i<0?suggestions.length-1:Math.max(0,i-1))}
        }}/>
      <kbd>{/Mac/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd></div>
    {show&&<div className="query-options" id={list} role="listbox" aria-label="Gợi ý tìm kiếm">
      {suggestions.map((label,i)=><button type="button" role="option" aria-selected={active===i} id={list+i} tabIndex={-1} key={label}
        onMouseDown={e=>e.preventDefault()} onClick={()=>choose(label)}><Icon name="search" size={14}/>{label}</button>)}</div>}
  </div>
}

