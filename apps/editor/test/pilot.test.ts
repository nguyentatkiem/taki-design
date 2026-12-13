import {expect,it} from 'vitest'
import {readFileSync} from 'node:fs'
import {packPath} from '../src/taki/catalog-index'
import {catalog,resolveCard,initialValues,isCanvix,normalize} from '../src/taki/catalog'
import {readTavlaFile} from '../src/export/tavlaFile'

function packFor(card: typeof catalog[number]) {
  return JSON.parse(readFileSync('pilot-public/' + packPath(card), 'utf8'))
}

it('opens each locked definition, preserves every editable layer and resolves local images',()=>{
 let pages=0,layers=0,styles=0
 for(const card of catalog){
  const variants=isCanvix(card)?(['base','aurora','ink'] as const):(['base'] as const)
  for(const style of variants){
   const doc=resolveCard(card,style,initialValues(card),packFor(card))
   expect(doc.pages).toHaveLength(card.pages)
   const elements=doc.pages.flatMap(p=>p.elements)
   expect(elements).toHaveLength(card.layers)
   expect([doc.width,doc.height]).toEqual([card.w,card.h])
   for(const id of [...JSON.stringify(doc).matchAll(/"assetId":"lib:([^"]+)"/g)].map(m=>m[1]))expect(readFileSync('pilot-public/library/'+id).length).toBeGreaterThan(0)
   if(style==='base'){pages+=doc.pages.length;layers+=elements.length}
   styles++
  }
 }
 expect([catalog.length,pages,layers,styles]).toEqual([957,1773,78119,1201])
},20000)
it('fills Vietnamese labels on all Canvix styles while keeping the source immutable',()=>{
 for(const card of catalog.filter(isCanvix)){
  const values=initialValues(card)
  for(const key of card.fields)values[key]='Đặng Minh, Ánh '+key
  for(const variant of ['base','aurora','ink'] as const){
   const doc=resolveCard(card,variant,values,packFor(card)),text=doc.pages.flatMap(p=>p.elements.flatMap(e=>e.type==='text'?[e.text]:[])).join('\n')
   for(const key of card.fields)expect(text).toContain(values[key])
   expect(text).not.toContain('{{')
  }
 }
 expect(normalize('THỰC ĐƠN')).toBe('thuc don')
})
it('rejects truncated media headers and invalid media lengths',()=>{
 const enc=new TextEncoder(),magic=enc.encode('TAVLA2\n')
 expect(readTavlaFile(magic)).toBeNull()
 const hdr=enc.encode(JSON.stringify({update:1,media:[{id:'clip',mime:'video/mp4',size:80}]}))
 const b=new Uint8Array(magic.length+4+hdr.length+1);b.set(magic);new DataView(b.buffer).setUint32(magic.length,hdr.length,true);b.set(hdr,magic.length+4)
 expect(readTavlaFile(b)).toBeNull()
})

