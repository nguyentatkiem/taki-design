import {useState} from 'react'
import {useEditor} from '../editor/Editor'
import {useDoc,useUI} from '../editor/hooks'
import {makeQr} from '../doc/factory'
import type {QrElement} from '../doc/types'

export function StudioCommands(){
  const editor=useEditor(), ids=useUI(s=>s.selection)
  const current=useDoc(s=>ids.length===1?s.elements[ids[0]]:null)
  return <><QrForm key={current?.id} selected={current?.type==='qr'?current:undefined}/>
    <button onClick={()=>editor.ui.set({findOpen:true})}>Tìm và thay chữ</button>
    <button onClick={()=>editor.ui.set({commandOpen:true})}>Bảng lệnh</button></>
}
function QrForm({selected}:{selected?:QrElement}){
  const editor=useEditor()
  const [value,setValue]=useState(selected?.value??'')
  const [color,setColor]=useState(selected?.color??'#13243b')
  return <form className="tk-form" onSubmit={e=>{
    e.preventDefault()
    if(!value.trim()||selected?.locked)return
    if(selected)editor.update(selected.id,{value:value.trim(),color} as Partial<QrElement>)
    else editor.add([makeQr(value.trim(),{color,margin:4})])
  }}>
    <label>Nội dung hoặc liên kết QR<input required maxLength={500} value={value} onChange={e=>setValue(e.target.value)}/></label>
    <label>Màu mã QR<input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>
    <button className="tk-primary" disabled={selected?.locked||!value.trim()}>{selected?'Cập nhật mã QR':'Chèn mã QR'}</button>
  </form>
}
