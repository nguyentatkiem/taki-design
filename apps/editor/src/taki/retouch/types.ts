import { factorFor } from '../../vendor/canvix/src/lib/upscale'
import type { Stroke } from '../../tools/cutout'

export type Operation = { kind:'erase'; strokes:Stroke[] } | { kind:'enlarge'; factor:number }
export interface Result { blob:Blob; width:number; height:number }
export interface Request { blob:Blob; operation:Operation }

export function canEnlarge(w:number,h:number,factor:number) {
  return w>0 && h>0 && Number.isInteger(factor) && factor>=2 &&
    factorFor(w,h,factor)===factor && w*h*factor*factor<=40_000_000
}
