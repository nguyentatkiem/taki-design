import {makeImage, makeShape, makeText} from '../doc/factory'
import {coverCrop} from '../canvas/cover'
import type {Element, TextElement} from '../doc/types'
import type {TemplateDef} from './index'
import {sectors} from './sector-briefs'
import media from './media-sizes.json'

type Box = [number,number,number,number]
type Composition = {size:[number,number], photo:Box, title:Box, detail:Box, align?:TextElement['align'], arch?:boolean}
const compositions:Composition[] = [
  {size:[1080,1350], photo:[.06,.36,.88,.40], title:[.06,.13,.88,.21], detail:[.06,.78,.86,.08]},
  {size:[1080,1080], photo:[.53,.14,.42,.66], title:[.05,.21,.45,.32], detail:[.05,.58,.43,.22], arch:true},
  {size:[1080,1920], photo:[0,.11,1,.51], title:[.06,.65,.88,.14], detail:[.06,.80,.87,.07]},
  {size:[1600,900], photo:[.05,.16,.43,.63], title:[.52,.18,.43,.36], detail:[.52,.58,.43,.21]},
  {size:[1080,1350], photo:[.10,.37,.80,.44], title:[.05,.12,.90,.23], detail:[.06,.82,.88,.06], align:'center',arch:true},
  {size:[1080,1080], photo:[.05,.15,.90,.39], title:[.05,.57,.90,.17], detail:[.05,.75,.9,.11]},
  {size:[1080,1920], photo:[.07,.38,.86,.42], title:[.07,.12,.86,.24], detail:[.07,.82,.86,.065],arch:true},
  {size:[1600,900], photo:[.59,.12,.36,.71], title:[.05,.18,.52,.36], detail:[.05,.6,.50,.20]},
  {size:[1200,1200], photo:[.05,.14,.40,.65], title:[.49,.19,.46,.30], detail:[.49,.56,.45,.21]},
  {size:[1440,810], photo:[.06,.22,.35,.57], title:[.46,.19,.48,.36], detail:[.46,.60,.47,.18], arch:true},
]
const palettes = [
  ['#F4E9DC','#342623','#A54326'],['#112A30','#F4FAED','#83D7B4'],['#FEF0B8','#35251F','#AD421B'],
  ['#F4DFE7','#401D3F','#97305E'],['#173D5E','#F0F8FF','#86D8EB'],['#E9EEDC','#1C3B2D','#466B40'],
  ['#322443','#FCF4ED','#E3AED4'],['#F5F2EB','#142A40','#1E59A4'],['#772D24','#FFF2DA','#F5B383'],
]
const solid = (color:string) => ({type:'solid' as const,color})
export const SECTOR_DESIGNS = sectors.flatMap((sector,sectorIndex)=>sector.subjects.map((subject,index)=>{
  const id = 'nganh-'+(sectorIndex+1)+'-'+(index+1)
  const name = sector.name+' · '+subject
  const layout = compositions[index]
  const [width,height] = layout.size
  const [paper,ink,accent] = palettes[(sectorIndex+index*2)%palettes.length]
  const layers:Element[]=[]
  function box(bounds:Box){
    const [x,y,w,h]=bounds
    return {x:x*width,y:y*height,w:w*width,h:h*height}
  }
  function rule(bounds:Box,color:string){
    layers.push(makeShape('rect',{...box(bounds),fill:solid(color)}))
  }
  function text(value:string,bounds:Box,size:number,weight:number,align:TextElement['align']='left',headline=false){
    layers.push(makeText({...box(bounds),name:headline?'Tiêu đề':value,text:value,fontSize:size,
      fontFamily:headline && index%3===0?'Playfair Display':'Inter',fontWeight:weight,
      color:ink,align,lineHeight:1.13,...(value.includes('{{')?{takiPattern:value}:{})}))
  }
  const base = Math.min(width,height)
  const art = sector.imagery[index%sector.imagery.length]
  const path = art.includes('/')?art:'photos/'+art+'.jpg'
  const [iw,ih]=media[path as keyof typeof media]
  const picture=box(layout.photo)
  layers.push(makeImage({...picture,assetId:'lib:'+path,crop:coverCrop(iw,ih,picture.w,picture.h),mask:layout.arch?'arch':null}))
  rule([.05,.092,.90,.003],ink)
  rule([.05,.90,.90,.004],ink)
  rule([.05,.026,.009,.041],accent)
  text('{{company}}',[.076,.026,.47,.052],base*.031,700)
  text(sector.name.toLocaleUpperCase('vi'),[.55,.03,.4,.04],base*.022,690,'right')
  const titleBox=box(layout.title)
  const size=Math.min(base*.099,titleBox.h*.41,titleBox.w/(Math.max(...subject.split(' ').map(w=>w.length))*.62))
  text(subject, layout.title,size,780,layout.align,true)
  text(sector.detail,layout.detail,Math.min(base*.035,box(layout.detail).h*.36),480,layout.align)
  text(sector.action,[.05,.928,.42,.061],base*.031,680)
  text('{{website}}',[.52,.928,.43,.061],base*.03,640,'right')
  const def:TemplateDef={id,name,width,height,category:sector.name,pages:[{name:subject,background:solid(paper),elements:layers}]}
  return {def,record:{key:'vn:'+id,slug:id,name,group:sector.name,w:width,h:height,pages:1,layers:layers.length,
    industries:[sector.industry],fields:['company','website'],original:sector.name+' '+subject+' '+sector.detail}}
}))
