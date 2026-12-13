import type {Asset,Element,Fill,ShapeKind} from '../doc/types'
import {makeText,makeImage,makeLine,makeShape,makeSvg,makeDraw,makeQr,makeChart,makeTable} from '../doc/factory'
import {makeTemplate,type TemplatePage} from '../templates'
import {createDesign} from '../io/designs'
import {prepareImage} from '../io/upload'
import {sanitizeSvg} from '../render/safe'
import {SHAPE_KINDS} from '../render/shapes'
import translations from './a02-labels.json'

// A.02 exported loose JSON. Every accessed value is validated or copied into a typed factory.
type RecordValue=Record<string,any>
const dict=(x:unknown):x is RecordValue=>typeof x==='object'&&x!==null&&!Array.isArray(x)
function number(x:unknown,fallback=0){if(x===undefined)return fallback;if(typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>1e7)throw Error('Tọa độ trong tệp không hợp lệ.');return x}
function color(x:unknown,fallback:string){return typeof x==='string'&&/^(#[\da-f]{3,8}|transparent|white|black|rgba?\([\d\s.,%]+\))$/i.test(x)?x:fallback}
function ref(x:unknown){if(typeof x!=='string'||!(/^(?:user\d+|lib:(?:art|photos|stickers|tex|backgrounds)\/[\w.-]+)$/).test(x)||x.includes('..'))throw Error('Tham chiếu ảnh không hợp lệ.');return x}
function fill(x:unknown):Fill{
 if(!dict(x))return {type:'solid',color:color(x,'#ffffff')}
 if(x.type==='gradient')return {type:'linear',angle:number(x.angle),stops:[{offset:0,color:color(x.from,'#ffffff')},{offset:1,color:color(x.to,'#000000')}]}
 if(x.type==='image')return {type:'image',assetId:ref(x.assetId),fit:'cover',opacity:1}
 if(x.type&&x.type!=='solid')throw Error('Kiểu nền của tệp A.02 chưa được hỗ trợ.')
 return {type:'solid',color:color(x.color,'#ffffff')}
}
function layer(e:RecordValue,ot:boolean,values:RecordValue,smart:boolean):Element{
 const base={x:number(e.x),y:number(e.y),w:number(ot?e.w:e.width),h:number(ot?e.h:e.height),rotation:number(e.rotation),locked:!!e.lock,hidden:!!e.hide,opacity:number(e.opacity,1)}
 const kind=e.type==='shape'?e.shape:e.type
 if(kind==='text'||kind==='sticker'){
  const source=String(kind==='sticker'?e.char:e.text??'')
  const text=smart?((translations as Record<string,string>)[source]??source).replace(/\{\{\s*(\w+)\s*\}\}/g,(_m,k)=>String(values[k]??'')):source
  const size=number(e.fontSize,24)
  return makeText({...base,text,fontFamily:String(e.fontFamily??(kind==='sticker'?'Noto Color Emoji':'Inter')),fontSize:size,fontWeight:number(e.fontWeight,e.bold?700:400),align:kind==='sticker'?'center':(['left','right','center','justify'].includes(e.align)?e.align:'left'),italic:!!e.italic,underline:!!e.underline,uppercase:!!e.uppercase,letterSpacing:number(e.letterSpacing)*(ot?1:1000/Math.max(1,size)),lineHeight:number(e.lineHeight,1.2),color:color(e.color??e.fill,'#101d39')})
 }
 if(kind==='image'){const image=makeImage({...base,assetId:ref(e.assetId),radius:number(e.radius)});image.filters={...image.filters,brightness:(number(e.br,1)-1)*100,contrast:(number(e.co,1)-1)*100,saturation:(number(e.sa,1)-1)*100};return image}
 if(kind==='svg'){const svg=sanitizeSvg(String(e.svg??''));if(!svg)throw Error('SVG không hợp lệ.');return makeSvg(svg,base)}
 if(kind==='qr')return makeQr(String(e.value??''),{...base,color:color(e.color,'#000000'),background:color(e.background,'#ffffff'),margin:number(e.margin,1)})
 if(kind==='draw')return makeDraw({...base,w0:base.w,h0:base.h,paths:[{d:String(e.path??''),color:color(e.color,'#101d39'),width:number(e.thick,3),tool:'pen'}]})
 if(kind==='line')return makeLine({...base,width:number(ot?e.width:e.strokeWidth,2),color:color(e.color??e.stroke,'#101d39'),dash:e.dashed||e.dash==='dash'?'dash':'solid'})
 if(kind==='chart'||kind==='table'){
  if(kind==='table'&&(number(e.rows)<1||number(e.cols)<1||e.rows*e.cols>10000))throw Error('Bảng vượt giới hạn.')
  const el=kind==='chart'?makeChart(e.kind??'bar',base):makeTable(e.rows,e.cols,base)
  for(const key of Object.keys(el))if(Object.hasOwn(e,key)&&!['id','type','x','y','w','h','hidden','locked'].includes(key))Object.assign(el,{[key]:e[key]})
  return el
 }
 if(SHAPE_KINDS.some(shape => shape.kind === kind)||kind==='path'){
  return makeShape(kind as ShapeKind,{...base,fill:fill(e.fill??e.color),radius:number(e.radius??e.cornerRadius),stroke:dict(e.stroke)?{color:color(e.stroke.color,'#111111'),width:number(e.stroke.width),dash:'solid'}:e.strokeWidth?{color:color(e.stroke,'#111111'),width:number(e.strokeWidth),dash:'solid'}:null,...(kind==='path'?{path:String(e.pathData??e.path??''),w0:number(e.w0,100),h0:number(e.h0,100)}:{})})
 }
 throw Error('Lớp chưa được hỗ trợ: '+String(kind))
}
export async function importA02(file:File){
 if(file.size>40*1024*1024)throw Error('Tệp A.02 vượt 40 MiB.')
 const raw=JSON.parse(await file.text(),(key,value)=>{
   if(['__proto__','constructor','prototype'].includes(key))throw Error('Tệp A.02 có thuộc tính không hợp lệ.')
   return value
 })
 if(raw?.type!=='TAKI.A.02'||!dict(raw.data))throw Error('Tệp JSON không thuộc phiên bản A.02.')
 const d=raw.data,t=d.t
 if(!dict(t)||!['ot','cv'].includes(t.s)||![t.w,t.h].every(n=>Number.isInteger(n)&&n>0&&n<15000)||!Array.isArray(d.pages)||!d.pages.length||d.pages.length>250||typeof d.title!=='string')throw Error('Dữ liệu A.02 không hợp lệ.')
 let count=0
 const pages:TemplatePage[]=d.pages.map((p:unknown,i:number)=>{
  try{
   if(!Array.isArray(p)||!Array.isArray(p[1])||(count+=p[1].length)>100000)throw Error('Cấu trúc trang không hợp lệ.')
   return {background:fill(p[0]),elements:p[1].map((e:unknown)=>{if(!dict(e))throw Error('Lớp không hợp lệ.');return layer(e,t.s==='ot',dict(d.vals)?d.vals:{},Array.isArray(t.f)&&t.f.length>0)})}
  }catch(e){throw Error('Trang '+(i+1)+' · '+(e instanceof Error?e.message:'Lỗi dữ liệu'))}
 })
 const uploads:Asset[]=[]
 const referenced=new Set(pages.flatMap(p=>[...(p.background.type==='image'?[p.background.assetId]:[]),...p.elements.flatMap(e=>e.type==='image'&&e.assetId?[e.assetId]:[])]))
 for(const key of referenced){
  if(!key.startsWith('user'))continue
  const url=d.assets?.[key]
  if(typeof url!=='string'||!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(url))throw Error('Thiếu ảnh đã tải lên trong tệp A.02.')
  const blob=await (await fetch(url)).blob()
  if(blob.size>8*1024*1024)throw Error('Ảnh nhúng vượt 8 MiB.')
  const bitmap=await createImageBitmap(blob),pixels=bitmap.width*bitmap.height;bitmap.close()
  if(pixels>40000000)throw Error('Ảnh nhúng vượt 40 triệu điểm ảnh.')
  const asset=await prepareImage(blob,key);uploads.push({...asset,id:key})
 }
 const built=await makeTemplate({id:'a02-import',name:d.title,category:'A.02',width:t.w,height:t.h,pages},{strict:true}).build()
 built.assets.push(...uploads)
 return createDesign(built)
}
