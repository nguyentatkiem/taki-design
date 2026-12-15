import { DesignDoc } from '../doc/design'
import { makeShape, makeText, makeImage } from '../doc/factory'
import type { Element, TextElement, Asset } from '../doc/types'
import { fitInBox } from '../canvas/tidy'
import { ensureFont } from '../fonts/fonts'
import { renderPageBlob } from '../export/render'
import { writeTavlaFile } from '../export/tavlaFile'
import { download } from './download'

import {stackInRect} from '../vendor/canvix/src/lib/design-engine/stack'
import {campaigns,type CampaignKind,type CampaignBrief} from './campaign-presets'
export type {CampaignBrief} from './campaign-presets'
export const kitFormats = [
  {key:'poster',label:'Poster Facebook',w:1080,h:1080},
  {key:'portrait',label:'Bài dọc',w:1080,h:1350},
  {key:'story',label:'Story',w:1080,h:1920},
  {key:'cover',label:'Ảnh bìa sự kiện',w:1920,h:1005},
  {key:'slides',label:'Slide giới thiệu',w:1600,h:900},
  {key:'certificate',label:'Chứng nhận',w:1600,h:1132}
] as const
export type KitItem = { slot?:string;format:typeof kitFormats[number]; doc:DesignDoc }
const ink='#122644',paper='#F3F4ED',light='#FFFFFF'
const rect=(x:number,y:number,w:number,h:number,color:string)=>makeShape('rect',{x,y,w,h,fill:{type:'solid',color},locked:true})
const disk=(x:number,y:number,size:number,color:string)=>makeShape('ellipse',{x,y,w:size,h:size,fill:{type:'solid',color},locked:true})

function text(value:string,x:number,y:number,w:number,h:number,size:number,color:string,weight=600,extra:Partial<TextElement>={}) {
  const el=makeText({name:value.slice(0,52),text:value,x,y,w,h,fontSize:size,color,fontWeight:weight,
    fontFamily:'DM Sans',lineHeight:1.1,...extra})
  el.fontSize=fitInBox(el)
  return el
}
function rings(x:number,y:number,d:number,outer:string,inner:string) {
  return [disk(x,y,d,outer),disk(x+d*.14,y+d*.14,d*.72,inner),disk(x+d*.3,y+d*.3,d*.4,outer)]
}

export async function campaignKit(input:CampaignBrief,tone:string,logo?:Asset,kind:CampaignKind='training',includeCertificate=false):Promise<KitItem[]> {
  await Promise.all([400,600,700,800].map(weight=>ensureFont('DM Sans',weight)))
  const [blue,mint]=tone==='green'?['#116047','#F2DD8F']:tone==='red'?['#8E2047','#FFCC95']:['#214EE8','#B5F47B']
  const a=input
  const kit:KitItem[]=[]
  try {
    for (const format of kitFormats) {
      if(format.key==='portrait'||(!includeCertificate&&kind!=='training'&&kind!=='certificate'&&format.key==='certificate'))continue
      const doc=new DesignDoc()
      kit.push({doc,format})
      doc.setMeta({title:a.title+' · '+format.label,width:format.w,height:format.h,unit:'px'})
      const page=(name:string,bg:string,elements:Element[])=>{
        if(logo){
          const brandLine=elements.find(el=>el.type==='text'&&el.text===a.brand)
          if(brandLine){
            doc.addAsset(logo)
            const side=Math.min(brandLine.h,80),k=Math.min((side*.84)/logo.width,(side*.84)/logo.height)
            elements.push(rect(brandLine.x,brandLine.y,side,side,light),makeImage({assetId:logo.id,
              x:brandLine.x+(side-logo.width*k)/2,y:brandLine.y+(side-logo.height*k)/2,w:logo.width*k,h:logo.height*k,name:'Logo đơn vị',locked:true}))
            brandLine.x+=side+16;brandLine.w-=side+16
          }
        }
        const id=doc.addPage({name,background:{type:'solid',color:bg}})
        doc.addElements(id,elements)
      }
      if(kind!=='training'&&format.key!=='certificate') {
        const preset=campaigns[kind], w=format.w, h=format.h
        const wide=w>h, pad=Math.round(Math.min(w,h)*.065)
        const dark=format.key==='story' || format.key==='cover'
        const bg=dark?blue:paper, fg=dark?light:ink, accent=dark?mint:blue
        const contentW=wide?w*.67:w-pad*2
        const bands=stackInRect({x:pad,y:h*.18,width:contentW,height:h*.62},
          ['label','headline','subline','body'],Math.round(h*.017))
        const line=(i:number,value:string,size:number,color:string,weight:number)=>{
          const b=bands[i]
          return text(value,b.x,b.y,b.width,b.height,size,color,weight)
        }
        const artwork=wide?[rect(w*.77,0,w*.23,h,accent),...rings(w*.8,h*.32,w*.17,bg,accent)]:[rect(0,0,w,h*.026,accent)]
        page(format.label,bg,[...artwork,text(a.brand,pad,h*.07,contentW,h*.075,h*.045,fg),
          line(0,preset.name.toLocaleUpperCase('vi'),h*.047,accent,700),
          line(1,a.title,Math.min(w*.105,h*.13),fg,800),line(2,a.speaker,h*.064,accent,800),
          line(3,a.date+'  ·  '+a.venue,h*.04,fg,600),rect(pad,h*.83,contentW,3,accent),
          text(preset.action+'  ·  '+a.contact,pad,h*.86,contentW,h*.09,h*.042,fg,700)])
        if(format.key==='slides'){
          const sections=stackInRect({x:pad,y:h*.28,width:w-2*pad,height:h*.62},['body','body','body'],h*.032)
          const details=([['recipient',a.recipient],['venue',a.venue],['contact',a.contact]] as const).flatMap(([key,value],i)=>{
            const b=sections[i]
            return [text(preset.labels[key],b.x,b.y,b.width*.28,b.height,h*.037,blue,700),
              text(value,b.x+b.width*.3,b.y,b.width*.7,b.height,h*.055,ink,600)]
          })
          page(preset.action,paper,[text(a.brand,pad,h*.06,w-2*pad,h*.07,h*.041,ink),
            text(a.title,pad,h*.15,w-2*pad,h*.1,h*.075,ink,800),...details])
        }
      } else if(format.key==='poster') {
        page(format.label,paper,[rect(0,0,1080,150,ink),text(a.brand,68,49,920,60,44,light),
          ...rings(814,178,166,blue,mint),text('KHAI GIẢNG',70,222,610,68,45,blue,800),
          text(a.title,64,363,930,304,130,ink,800),rect(68,753,944,4,ink),
          text(a.date,70,792,450,77,56,ink,700),text(a.venue,556,792,450,77,48,ink),
          text(a.speaker,70,900,520,74,45,ink),text(a.contact,616,914,390,66,32,blue)])
      } else if(format.key==='story') {
        page(format.label,blue,[text(a.brand,82,115,900,98,64,light),...rings(664,276,300,mint,blue),
          text('KHAI GIẢNG',82,526,870,90,53,mint,800),text(a.title,75,682,924,485,158,light,800),
          rect(80,1240,920,4,mint),text(a.date,82,1312,900,108,77,light,700),text(a.venue,82,1443,905,100,58,light),
          text(a.speaker,82,1574,905,90,48,light),text(a.contact,82,1740,900,82,46,mint)])
      } else if(format.key==='cover') {
        page(format.label,ink,[rect(1320,0,600,1005,blue),...rings(1390,295,460,mint,blue),
          text(a.brand,100,100,1100,90,58,light),text('KHAI GIẢNG',100,280,1070,70,45,mint),
          text(a.title,96,397,1150,310,132,light,800),rect(100,772,1120,4,mint),
          text(a.date+'  ·  '+a.venue,100,814,1120,86,53,light)])
      } else if(format.key==='slides') {
        const header=()=>[text(a.brand,80,65,1400,65,42,ink,700),rect(80,155,1440,3,ink)]
        page('Giới thiệu',paper,[...header(),text('CHƯƠNG TRÌNH ĐÀO TẠO',82,244,1060,60,40,blue),
          text(a.title,78,338,1140,310,122,ink,800),...rings(1220,315,288,blue,mint),
          text(a.date+'  ·  '+a.venue,82,734,1400,76,48,ink)])
        page('Giảng viên',blue,[text(a.brand,80,65,1400,65,42,light),text('GIẢNG VIÊN',80,248,950,70,44,mint),
          text(a.speaker,78,347,1220,245,118,light,800),rect(82,694,1420,4,mint),
          text(a.title,82,747,1380,78,51,light)])
        page('Thông tin tham dự',paper,[...header(),text('Thông tin tham dự',78,222,1400,132,96,ink,800),
          text('THỜI GIAN',82,442,640,60,35,blue),text(a.date,82,525,645,118,68,ink,700),
          text('ĐỊA ĐIỂM',825,442,650,60,35,blue),text(a.venue,825,525,660,118,68,ink,700),
          rect(80,715,1440,3,ink),text(a.contact,82,755,1410,72,45,ink)])
      } else {
        page(format.label,paper,[rect(0,0,1600,44,blue),rect(74,125,4,862,blue),
          text(a.brand,132,122,1160,72,50,ink),...rings(1270,112,210,blue,mint),
          text('CHỨNG NHẬN',128,315,1300,112,86,blue,800),
          text(a.recipient,126,477,1330,170,108,ink,700,{takiPattern:'{{recipient_name}}'}),
          text('Đã hoàn thành chương trình',132,687,1260,69,44,ink,400),
          text(a.title,130,762,1320,108,68,ink,700),rect(132,936,1320,3,ink),
          text(a.date,132,969,570,82,42,ink),text(a.speaker,750,969,700,82,42,ink,600,{align:'right'})])
      }
    }
    return kit
  } catch(e) {kit.forEach(({doc})=>doc.destroy());throw e}
}

export async function exportCampaign(kit:KitItem[],name:string){
  const {default:Zip}=await import('jszip')
  const zip=new Zip()
  for(const {doc,format,slot} of kit){
    const folder=zip.folder(slot??format.key)!
    folder.file(format.key+'.takidesign',await writeTavlaFile(doc))
    const snap=doc.toSnapshot()
    for(const [i,id] of snap.pageOrder.entries())
      folder.file(String(i+1).padStart(2,'0')+'.png',await renderPageBlob(doc,snap,id,{type:'png',scale:1}))
  }
  return download(await zip.generateAsync({type:'blob'}),name+' - Bo chien dich.zip')
}
