import type {Element, MotionPoint, PageTransition} from '../doc/types'
import {pageAnimationLength} from './animate'

const neutral:MotionPoint={ms:0,x:0,y:0,scale:1,opacity:1}
export function motionAt(points:MotionPoint[],ms:number):MotionPoint{
  let from=neutral
  for(const to of points){
    if(ms<to.ms){
      const t=Math.max(0,(ms-from.ms)/(to.ms-from.ms))
      const mix=(a:number,b:number)=>a+(b-a)*t
      return {ms,x:mix(from.x,to.x),y:mix(from.y,to.y),scale:mix(from.scale,to.scale),opacity:mix(from.opacity,to.opacity)}
    }
    from=to
  }
  return from
}
export function motionDuration(elements:(Element|undefined)[]){
  return elements.reduce((end,e)=>Math.max(end,e?.motion?.at(-1)?.ms??0),pageAnimationLength(elements.map(e=>e?.anim)))
}
export const transitionMs={none:0,fade:500,slide:550,zoom:550,flip:600,circle:700}
export function transitionAt(kind:PageTransition,ms:number){
  const duration=transitionMs[kind]
  const t=duration ? 1-(1-Math.max(0,Math.min(1,ms/duration)))**3 : 1
  const zoom=kind==='zoom'?.88+.12*t:1
  return {alpha:kind==='circle'?1:t, x:kind==='slide'?.08*(1-t):0, sx:kind==='flip'?Math.cos((1-t)*Math.PI*.48):zoom,
    sy:zoom,radius:kind==='circle'?t:1}
}
export function drawTransition(ctx:CanvasRenderingContext2D,frame:HTMLCanvasElement,kind:PageTransition,ms:number){
  const {width:w,height:h}=ctx.canvas
  if(ms>=transitionMs[kind]||!transitionMs[kind]){ctx.drawImage(frame,0,0,w,h);return}
  const pose=transitionAt(kind,ms)
  ctx.save();ctx.fillStyle='black';ctx.fillRect(0,0,w,h)
  if(pose.radius<1){ctx.beginPath();ctx.arc(w/2,h/2,Math.hypot(w,h)*pose.radius/2,0,Math.PI*2);ctx.clip()}
  ctx.globalAlpha=pose.alpha
  ctx.translate(w*(.5+pose.x),h/2);ctx.scale(pose.sx,pose.sy);ctx.drawImage(frame,-w/2,-h/2,w,h)
  ctx.restore()
}
