import {normalize} from '../browse'
import type {Field,Selection} from './data'

const terms = [
  ['recipient_name','ho ten','ho va ten','ten hoc vien','fullname','ho ten nguoi nhan'],
  ['product_name','ten san pham','san pham','product'],
  ['price','don gia','gia ban','gia'],
  ['sku','ma san pham','ma hang'],
  ['title','tieu de','headline'],
  ['qr','qr code','link','url','lien ket'],
  ['image','photo','anh','ten anh','hinh anh'],
  ['color','mau nen','mau sac'],
  ['look','hieu ung','bo loc'],
]
const clean=(s:string)=>normalize(s.replace(/[_-]/g,' ')).replace(/[^a-z0-9]/g,'')
export function columnHints(fields:Field[],headers:string[],choices:Selection){
  const pairs:Record<string,string>=Object.create(null)
  for(const f of fields){
    if(choices[f.key]?.column.startsWith(':')||choices[f.key]?.value)continue
    const names=[f.key,f.label,f.kind??''].filter(Boolean).map(clean)
    const candidates=new Set(names)
    for(const group of terms.map(row=>row.map(clean)))if(group.some(n=>names.includes(n)))group.forEach(n=>candidates.add(n))
    const exact=headers.filter(h=>candidates.has(clean(h)))
    if(exact.length===1)pairs[f.key]=exact[0]
  }
  return pairs
}
export function safeHints(value:unknown,fields:Field[],headers:string[],choices:Selection){
  const pairs:Record<string,string>=Object.create(null)
  if(!value||typeof value!=='object'||Array.isArray(value))return pairs
  for(const f of fields){
    const h=Object.hasOwn(value,f.key)?(value as Record<string,unknown>)[f.key]:null
    if(typeof h==='string'&&headers.includes(h)&&!choices[f.key]?.column.startsWith(':')&&!choices[f.key]?.value)pairs[f.key]=h
  }
  return pairs
}
