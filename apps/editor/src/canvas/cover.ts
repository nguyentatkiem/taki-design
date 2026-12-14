import type {Crop} from '../doc/types'

// Crop that covers a w x h box with an image of natural size iw x ih, centred.
export function coverCrop(iw: number, ih: number, w: number, h: number) {
  const ir = iw / ih;
  const br = w / h;
  if (ir > br) {
    const cw = br / ir;
    return { x: (1 - cw) / 2, y: 0, w: cw, h: 1 };
  }
  const ch = ir / br;
  return { x: 0, y: (1 - ch) / 2, w: 1, h: ch };
}

// Keep the current focal point when changing magnification in either crop control.
export function zoomCrop(base: Crop, crop: Crop, zoom: number) {
  const scale=Math.max(1,Math.min(5,zoom))
  const w=base.w/scale, h=base.h/scale
  return {
    x:Math.max(0,Math.min(1-w,crop.x+(crop.w-w)/2)),
    y:Math.max(0,Math.min(1-h,crop.y+(crop.h-h)/2)), w,h
  }
}
