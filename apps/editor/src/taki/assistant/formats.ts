import {socialResize} from '../../canvas/social-resize'
import type {DesignSnapshot} from '../../doc/types'
export function campaignFormat(source:DesignSnapshot,key:string,w:number,h:number,asset:(id:string)=>{width:number;height:number}|undefined){
  const next=socialResize(source,w,h,asset)
  const margin=Math.min(20,Math.max(0,Number(source.meta.takiSafeMargin??5)))/100
  for(const el of Object.values(next.elements)){
    if(el.locked||el.hidden)continue
    const label=el.name??''
    if(el.type==='text'&&/đăng ký|mua ngay|đặt lịch|cta/i.test(label+' '+el.text)&&el.w<=(1-2*margin)*w&&el.h<=(1-2*margin)*h){
      el.x=Math.max(margin*w,Math.min(el.x,w*(1-margin)-el.w))
      el.y=Math.max(margin*h,Math.min(el.y,h*(1-margin)-el.h))
    }
    if(el.type==='image'&&/chân dung|giảng viên|sản phẩm|ảnh chiến dịch|portrait|product/i.test(label)){
      const original=source.elements[el.id]
      if(original?.type==='image'){
        el.crop.x=Math.max(0,Math.min(1-el.crop.w,original.crop.x+original.crop.w/2-el.crop.w/2))
        el.crop.y=Math.max(0,Math.min(1-el.crop.h,original.crop.y+original.crop.h/2-el.crop.h/2))
      }
    }
  }
  const overrides=source.meta.takiFormats?.[key]??{}
  for(const [id,change] of Object.entries(overrides)){
    const el=next.elements[id]
    if(!el||el.locked||el.hidden)continue
    if(Number.isFinite(change.x))el.x=Math.max(0,Math.min(w-1,change.x))
    if(Number.isFinite(change.y))el.y=Math.max(0,Math.min(h-1,change.y))
  }
  next.meta.formatId=key
  return next
}
