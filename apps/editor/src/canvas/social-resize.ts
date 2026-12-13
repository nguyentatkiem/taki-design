import {resizeSnapshot} from './resize'
import {coverCrop} from './cover'
import {tidyText} from './tidy'
import type {DesignSnapshot} from '../doc/types'

// Sector templates use named text regions and a single editorial image.
// Resize their regions as a grid so portrait frames use the available height.
export function socialResize(source:DesignSnapshot,width:number,height:number,asset:(id:string)=>{width:number,height:number}|undefined){
  const result=resizeSnapshot(source,width,height,asset,'smart')
  if(source.meta.takiTemplate?.startsWith('vn:nganh-')){
    const scaleX=width/source.meta.width,scaleY=height/source.meta.height
    for(const layer of Object.values(result.elements)){
      const old=source.elements[layer.id]
      if(old.rotation||old.groupId)continue
      if(old.type!=='text'&&old.type!=='image'&&old.type!=='shape')continue
      Object.assign(layer,{x:old.x*scaleX,y:old.y*scaleY,w:old.w*scaleX,h:old.h*scaleY})
      if(layer.type==='image'&&old.type==='image'&&layer.assetId){
        const size=asset(layer.assetId)
        if(!size)continue
        const base=coverCrop(size.width,size.height,old.w,old.h)
        const target=coverCrop(size.width,size.height,layer.w,layer.h)
        const zoom=Math.max(1,base.w/old.crop.w)
        const w=target.w/zoom,h=target.h/zoom
        layer.crop={w,h,x:Math.max(0,Math.min(1-w,old.crop.x+(old.crop.w-w)/2)),y:Math.max(0,Math.min(1-h,old.crop.y+(old.crop.h-h)/2))}
      }
    }
  }
  return tidyText(result)
}
