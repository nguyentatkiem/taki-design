import {fontsVersion} from '../fonts/fonts'
import {curvedGeometry} from '../text/curve'
import {glyphSize,layoutText} from '../text/layout'
import type {TextElement,DesignSnapshot} from '../doc/types'
import type {Editor} from '../editor/Editor'

export function textFitsBox(candidate:TextElement,measureGlyphs=false){
  if(measureGlyphs && candidate.curve){
    const line=layoutText({...candidate,text:candidate.text.replace(/\n/g,' '),w:100000,list:'none'},fontsVersion())
    const arc=curvedGeometry(candidate,line.maxLineWidth)
    return arc.w<=candidate.w+1 && arc.h<=candidate.h+1
  }
  const layout=layoutText(candidate,fontsVersion())
  if(measureGlyphs){
    const ink=glyphSize(candidate,layout)
    // Canvas and SVG apply font hinting differently at gallery zoom levels.
    // Keep a small horizontal inset on a replaced string for its end glyphs.
    return ink.height<=candidate.h+1 && ink.width<=candidate.w*.96
  }
  return layout.height<=candidate.h+1 && layout.maxLineWidth<=candidate.w+1
}

export function fitInBox(layer:TextElement,measureGlyphs=false){
  const fits=(fontSize:number)=>textFitsBox({...layer,fontSize},measureGlyphs)
  if(fits(layer.fontSize))return layer.fontSize
  let low=Math.min(layer.fontSize,6),high=layer.fontSize
  for(let i=0;i<12;i++){
    const mid=(low+high)/2
    if(fits(mid))low=mid
    else high=mid
  }
  return low
}
export function tidyText(snapshot:DesignSnapshot){
  const {width,height}=snapshot.meta
  for(const page of Object.values(snapshot.pages)){
    const positions:number[]=[]
    for(const id of page.elementIds){
      const el=snapshot.elements[id]
      if(el?.type!=='text'||el.locked||el.hidden||el.rotation||el.groupId||el.curve)continue
      const w=Math.min(width,el.w),h=Math.min(height,el.h)
      const left=Math.min(width-w,Math.max(0,el.x))
      const aligned=positions.filter(x=>Math.abs(x-left)<=width*.009 && x+w<=width).sort((a,b)=>Math.abs(a-left)-Math.abs(b-left))[0]
      const x=aligned??left
      positions.push(x)
      const adjusted={...el,x,y:Math.max(0,Math.min(height-h,el.y)),w,h}
      adjusted.fontSize=fitInBox(adjusted)
      snapshot.elements[id]=adjusted
    }
  }
  return snapshot
}
export function tidyDesign(editor:Editor){
  const result=tidyText(editor.doc.toSnapshot())
  editor.doc.undo.stopCapturing()
  editor.doc.transact(()=>{
    for(const el of Object.values(result.elements)){
      const old=editor.s.elements[el.id]
      if(el.type==='text'&&old.type==='text'&&(old.x!==el.x||old.y!==el.y||old.w!==el.w||old.h!==el.h||old.fontSize!==el.fontSize))
        editor.doc.updateElement(el.id,{x:el.x,y:el.y,w:el.w,h:el.h,fontSize:el.fontSize})
    }
  })
  editor.doc.undo.stopCapturing()
}
