import {parseSvg} from '../render/ElementView'
import type {Editor} from '../editor/Editor'

// Preserve the relative lightness of backgrounds, accents and text when changing hue.
function luminance(hex:string){
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4)
  return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722
}
export function applyBrandColors(editor:Editor,palette:string[]){
  const colors=[...new Set(palette.filter(c=>/^#[0-9a-f]{6}$/i.test(c)))]
  if(!colors.length)return
  if(Math.min(...colors.map(luminance))>.16)colors.push('#141720')
  if(Math.max(...colors.map(luminance))<.65)colors.push('#FFFFFF')
  colors.sort((a,b)=>luminance(a)-luminance(b))
  const fields=new Set(['color','textColor','gridColor','headerColor','lineColor','background','headerFill','bodyFill','stripeFill'])
  const sources=new Set<string>()
  function visit(value:unknown,key:string,remap?:Map<string,string>):unknown {
    if(typeof value==='string' && fields.has(key) && /^#[\da-f]{3}(?:[\da-f]{3})?$/i.test(value)){
      const hex=value.length===4?'#'+[...value.slice(1)].map(c=>c+c).join(''):value
      sources.add(hex.toUpperCase())
      return remap?.get(hex.toUpperCase())??value
    }
    if(Array.isArray(value))return value.map(item=>visit(item,key,remap))
    if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,visit(v,key==='colors'?'color':k,remap)]))
    return value
  }
  const snapshot=editor.doc.toSnapshot()
  const editable=Object.values(snapshot.elements).filter(el=>!el.locked)
  for(const el of editable){
    if(el.type!=='svg')continue
    for(const original of parseSvg(el.svg).colors)
      el.colors[original]??=original==='currentColor'?'#101D39':original
  }
  const pages=Object.values(snapshot.pages)
  for(const page of pages)visit(page.background,'background')
  for(const el of editable)visit(el,'element')
  const ordered=[...sources].sort((a,b)=>luminance(a)-luminance(b))
  const mapping=new Map(ordered.map((color,i)=>[color,colors[ordered.length===1?Math.floor((colors.length-1)/2):Math.round(i*(colors.length-1)/(ordered.length-1))]]))
  editor.doc.undo.stopCapturing()
  editor.doc.transact(()=>{
    for(const page of pages)editor.doc.updatePage(page.id,{background:visit(page.background,'background',mapping) as typeof page.background})
    for(const el of editable){
      const mapped=visit(el,'element',mapping) as typeof el
      if(JSON.stringify(editor.s.elements[el.id])!==JSON.stringify(mapped))editor.doc.updateElement(el.id,mapped)
    }
  })
  editor.doc.undo.stopCapturing()
}
