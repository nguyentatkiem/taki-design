import type {Turn} from './thread'
import {fold} from './plan'

export function requestedDay(request:string,now=new Date()){
  if(!/\bhom qua\b/.test(fold(request)))return
  const day=new Date(now);day.setDate(day.getDate()-1);return day
}
export function pickTurn(request:string,turns:Turn[],visible?:Turn,now=new Date()){
  const number=fold(request).match(/phuong an\s*(\d+)/)?.[1]
  const day=requestedDay(request,now)
  const recent=[...turns].reverse()
  const approved=recent.filter(t=>t.approved!==undefined).sort((a,b)=>(b.approvedAt??b.time)-(a.approvedAt??a.time))
  const byDate=day?approved.find(t=>t.approvedAt!==undefined&&new Date(t.approvedAt).toDateString()===day.toDateString()):undefined
  const entry=day?byDate:number?visible??recent.find(t=>t.options.length>=Number(number)):approved[0]
  return entry?{entry,index:number?Number(number)-1:entry.approved??0}:undefined
}
export const approvalDate=(turn:Turn)=>new Date(turn.approvedAt??turn.time).toLocaleDateString('vi-VN')
