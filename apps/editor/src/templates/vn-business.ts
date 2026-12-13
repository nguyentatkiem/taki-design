import {makeImage,makeShape,makeText} from '../doc/factory'
import type {Element,ShapeKind,TextElement} from '../doc/types'
import type {TemplateDef,TemplatePage} from './index'
import {coverCrop} from '../canvas/cover'
import {briefs,collections} from './vn-briefs'
import sizes from './media-sizes.json'

const schemes=[
  ['#101D3F','#F6F8FF','#9BFBDF'],['#FFE6CC','#51232A','#FD876F'],
  ['#164A40','#FFFAE9','#F0DC80'],['#F9F1DA','#352541','#C6A4EB'],
  ['#183BC2','#FFFFFF','#DEFE73'],['#F5D5DD','#502539','#FF8464'],
  ['#382340','#FEF4CD','#F6ABCE'],['#D7EDF1','#0E3441','#6BC6CD'],
  ['#802F28','#FFF8EC','#FFC572'],['#EAEED9','#283D25','#BBD17D'],
]
const solid=(color:string)=>({type:'solid' as const,color})
const start=['class','menu','escape','hire','offer','deck','tips','ticket','contact','voucher']
function build(row:string[],i:number){
  const [industry,art,title,subtitle,a,b]=row
  const k=Math.floor(i/10), j=i%10, alt=j%2===1
  const group=collections[k],slug='viet-'+start[k]+'-'+(j+1)
  const [bg,ink,accent]=schemes[(j+3*k)%10]
  const onAccent='#142035'
  const [W,H]=[[1080,1350],[1080,1350],[1080,1920],[1080,1080],[1080,1350],[1600,900],[1080,1350],[1440,720],[1200,720],[1440,810]][k]
  const name=group+' · '+title.replaceAll('~',' ')
  const pages:TemplatePage[]=[]
  let layers:Element[]=[]
  const page=(label:string,color=bg)=>{
    layers=[]
    pages.push({background:solid(color),name:label,elements:layers,transition:'none'})
  }
  const S=(kind:ShapeKind,x:number,y:number,w:number,h:number,color=accent,radius=0)=>{
    layers.push(makeShape(kind,{x,y,w,h,fill:solid(color),radius}))
  }
  const R=(x:number,y:number,w:number,h:number,c=ink,radius=0)=>S('rect',x,y,w,h,c,radius)
  const T=(s:string,x:number,y:number,w:number,size:number,color=ink,weight=620,align:TextElement['align']='left',face='Inter')=>{
    const value=s.replaceAll('~','\n')
    const lineHeight=size>66?1.12:1.25
    layers.push(makeText({text:value,x,y,w,h:Math.ceil(lineHeight*size*value.split('\n').length),fontSize:size,
      fontWeight:weight,color,fontFamily:face,letterSpacing:size>=64?-35:0,align,lineHeight,
      ...(value.includes('{{')?{takiPattern:value}:{})}))
  }
  const headline=(x:number,y:number,w:number,max:number,align:TextElement['align']='left')=>{
    const chars=Math.max(...title.split('~').map(line=>line.length))
    T(title,x,y,w,Math.min(max,Math.floor(w/(chars*.60))),ink,alt?750:840,align,alt?'Playfair Display':'Inter')
  }
  const photo=(x:number,y:number,w:number,h:number,mask:ShapeKind|null=null,radius=0)=>{
    const path=art.includes('/')?art:'photos/'+art+'.jpg'
    const [iw,ih]=sizes[path as keyof typeof sizes]
    layers.push(makeImage({x,y,w,h,assetId:'lib:'+path,mask,radius,crop:coverCrop(iw,ih,w,h)}))
  }
  const badge=(s:string,x:number,y:number,w:number)=>{
    R(x,y,w,74,accent,37);T(s,x+10,y+19,w-20,27,onAccent,730,'center')
  }
  const foot=(left:string,right:string)=>{
    R(66,H-148,W-132,2); T(left,68,H-103,W*.49,31);T(right,W*.55,H-103,W*.39,31,ink,660,'right')
  }
  const star=(x:number,y:number,d:number)=>S(j%3?'star4':'flower',x,y,d,d)
  const short=title.includes('~')
  page(title.replaceAll('~',' '))
  if (k===0){
    T('{{organisation}}',64,54,560,35);T(a,548,65,468,22,ink,700,'right');R(65,140,950,3)
    if(alt){
      photo(65,214,450,772,'arch')
      headline(556,307,468,83)
      T(subtitle,557,575,440,38,ink,500)
      star(403,855,186)
    } else {
      headline(59,191,960,139)
      photo(66,short?554:413,948,short?444:587,null,22)
      star(821,short?480:339,149)
      T(subtitle,68,1034,950,38,ink,490)
    }
    if(alt)T('Đăng ký tham dự',65,1084,840,40)
    badge(b,718,1064-Number(!alt)*209,260)
    foot('Khai giảng  {{date}}','{{website}}')
  }else if(k===1){
    T('{{company}}',72,56,595,33); T('THỰC ĐƠN',654,61,344,26,ink,730,'right')
    if(alt){photo(70,160,935,525,null,260);headline(68,715,947,short?81:117,'center')}
    else{headline(62,143,965,short?99:134); photo(69,short?384:343,943,short?429:470,null,16);star(854,738,121)}
    T(subtitle,72,alt?927:869,940,36,ink,500,alt?'center':'left')
    R(70,994,940,3);T(a,72,1021,945,43);T(b,72,1100,945,43)
    R(0,1220,W,130,accent);T('Đặt món    /    {{phone}}',65,1261,950,36,onAccent,720,'center')
  }else if(k===2){
    photo(0,0,W,alt?1000:1090)
    R(0,953,W,967,bg,alt?0:64);badge(a,65,910,468)
    headline(68,1066,948,161)
    T(subtitle,70,short?1469:1344,918,46,ink,480)
    T(b,72,1603,850,62);star(822,1567,163)
    foot('{{company}}','{{phone}}')
  }else if(k===3){
    badge('ĐANG TUYỂN',62,54,293)
    T('{{company}}',435,73,575,34,ink,680,'right')
    if(alt){photo(687,195,325,497,'arch');headline(62,244,594,109)}
    else{photo(64,177,956,334,null,20);headline(62,536,948,short?84:103)}
    T(subtitle,67,alt?578:761,alt?577:956,alt?39:35,ink,500)
    T(a,67,865,723,28);T(b,791,858,221,32,ink,660,'right')
    R(0,947,W,133,accent);T('Gửi hồ sơ    →    {{email}}',68,990,948,35,onAccent,740,'center')
  }else if(k===4){
    T('{{company}}',66,57,595,33);T(a,528,62,483,24,ink,700,'right')
    if(alt){
      headline(60,158,960,short?86:128,'center');photo(98,392,884,563,'pill')
    }else{
      photo(0,163,1080,600);headline(62,805,965,short?87:126)
    }
    T(subtitle,65,1010,955,42,ink,510,alt?'center':'left');star(863,alt?317:672,145)
    R(61,1142,958,136,accent,24)
    T(b,93,1180,461,47,onAccent,800);T('{{website}}',568,1192,410,33,onAccent,590,'right')
  }else if(k===5 || k===6){
    const deck=k===5
    const brand='{{organisation}}'
    const left=alt&&deck?780:72
    const width=deck?730:945
    if(deck){
      photo(alt?0:855,0,745,H)
      T(brand,left,75,width,37);R(left,172,width-45,4)
      headline(left,260,width,short?111:125)
      T(subtitle,left,569,width,41,ink,510);T('{{date}}',left,756,width,37)
      star(alt?535:779,675,177)
    }else{
      T(brand,71,70,715,38);badge('01  /  03',787,50,219)
      headline(65,190,947,short?116:132)
      photo(70,short?512:416,940,short?486:582,alt?'arch':null,alt?0:30)
      T(subtitle,70,1053,940,45);foot('{{website}}','Vuốt tiếp   →')
    }
    ;[a,b].forEach((idea,n)=>{
      page('Bước '+(n+1),n===0?bg:ink)
      const fg=n===0?ink:bg
      const highlight=n===0?accent:bg
      T(brand,72,63,W-362,34,fg);T('0'+(n+2)+'   /   03',W-274,65,200,30,fg,650,'right')
      R(72,154,W-144,3,fg)
      T('0'+(n+1),62,deck?211:261,418,deck?224:248,highlight,870)
      S('star4',deck?78:820,deck?555:321,deck?133:143,deck?133:143,highlight)
      T(idea,deck?493:73,deck?269:646,deck?1005:934,deck?69:65,fg,690)
      R(72,H-147,W-144,3,fg)
      T(deck?'{{date}}':'{{website}}',72,H-103,480,32,fg)
      T(title.replaceAll('~',' '),W-564,H-104,490,30,fg,520,'right')
    })
  }else if(k===7){
    photo(alt?944:0,0,496,H)
    const x=alt?68:554
    T('{{company}}',x,57,557,32);badge(a,x+580,37,233)
    headline(x,164,824,short?89:122)
    T(subtitle,x,421,834,35,ink,530)
    for(let z=0;z<23;z++)R(x+36*z,512,21,4)
    T('{{date}}',x,569,363,40);T('{{venue}}',x+398,571,421,36,ink,650,'right')
    T(b,x,641,806,25)
  }else if(k===8){
    const x=alt?503:64
    photo(alt?0:772,0,428,H)
    T('{{company}}',x,62,555,34)
    star(x+543,46,86);R(x,166,625,2)
    T('{{full_name}}',x,221,652,66,ink,760)
    T(title,x,329,630,37,ink,580)
    T(subtitle,x,391,626,29,ink,450)
    R(x,502,621,2);T('{{phone}}',x,543,622,34);T('{{email}}',x,606,643,30,ink,490)
  }else{
    R(40,40,W-80,H-80,accent,36);R(48,48,W-96,H-96,bg,30)
    photo(alt?85:937,89,413,628,alt?'arch':null,27)
    const x=alt?565:104
    T('{{company}}',x,104,739,34);headline(x,200,752,86)
    T(b,x,339,750,Math.min(107,Math.floor(730/(b.length*.66))),ink,810)
    T(subtitle,x,504,751,34,ink,500)
    R(x,588,742,2);T(a,x,636,346,28);T('HSD   {{date}}',x+351,636,393,28,ink,590,'right')
  }
  const all=pages.flatMap(p=>p.elements)
  const fields=[...new Set(all.flatMap(el=>el.type==='text'?[...el.text.matchAll(/\{\{(\w+)\}\}/g)].map(m=>m[1]):[]))]
  const def:TemplateDef={id:slug,name,category:group,width:W,height:H,pages}
  return {def,record:{key:'vn:'+slug,name,group,w:W,h:H,pages:pages.length,layers:all.length,
    slug,fields,industries:[industry],original:'TAKI Việt Nam '+name+' '+subtitle}}
}
export const BUSINESS_VN=briefs.map(build)
