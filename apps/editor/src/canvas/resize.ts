import type {DesignSnapshot,Element} from '../doc/types'
import {coverCrop} from './cover'

// Magic resize: every element keeps its relative position on the page and
// scales by the smaller of the two ratios, so nothing falls off the edge.
// Elements that covered the page (backgrounds) are rescaled to cover again.
export function resizeSnapshot(snap: DesignSnapshot, W: number, H: number, assetSize: (id: string) => { width: number; height: number } | undefined, mode: 'smart'|'fit' = 'smart'): DesignSnapshot {
  const w0 = snap.meta.width;
  const h0 = snap.meta.height;
  const sx = W / w0;
  const sy = H / h0;
  const fit = Math.min(sx, sy);
  const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(2, Math.min(w0, h0) * 0.01);
  // Map one axis: an element spanning the page stretches with it, one touching
  // an edge stays glued to that edge, anything else keeps its relative centre.
  const axis = (pos: number, size: number, full: number, next: number, scale: number, s: number, lean: 'start' | 'end' | null = null) => {
    const spans = size >= full * 0.8;
    const start = near(pos, 0) || pos < 0;
    const end = near(pos + size, full) || pos + size > full;
    if (spans) {
      // Margins scale like everything else, so edges stay aligned with neighbours.
      const l = Math.max(0, pos) > 1 ? pos * scale : pos * s;
      const r = Math.max(0, full - pos - size) > 1 ? (full - pos - size) * scale : (full - pos - size) * s;
      return { pos: l, size: next - l - r, stretched: true };
    }
    const ns = size * scale;
    const before = pos;
    const after = full - pos - size;
    // Glued to an edge, or clearly closer to one side: keep that margin.
    if ((start && !end) || (!end && (before < after * 0.6 || (lean === 'start' && before <= after)))) return { pos: before * scale, size: ns, stretched: false };
    if ((end && !start) || (!start && (after < before * 0.6 || (lean === 'end' && after <= before)))) return { pos: next - after * scale - ns, size: ns, stretched: false };
    const c = ((pos + size / 2) / full) * next;
    return { pos: c - ns / 2, size: ns, stretched: false };
  };
  const elements: Record<string, Element> = {};
  for (const [id, el] of Object.entries(snap.elements)) {
    const background = el.x <= 0 && el.y <= 0 && el.w >= w0 && el.h >= h0 && !el.rotation && (el.type==='shape' || el.type==='image')
    if (mode==='fit' && !background) {
      elements[id] = {...el, x:(W-w0*fit)/2 + el.x*fit, y:(H-h0*fit)/2 + el.y*fit,
        w:el.w*fit, h:el.h*fit}
      continue
    }
    if (el.rotation) {
      const c = { x: ((el.x + el.w / 2) / w0) * W, y: ((el.y + el.h / 2) / h0) * H };
      const next = { ...el, w: el.w * fit, h: el.h * fit } as Element;
      next.x = c.x - next.w / 2;
      next.y = c.y - next.h / 2;
      elements[id] = next;
      continue;
    }
    const isText = el.type === 'text';
    const lean = el.type === 'text' ? (el.align === 'left' ? 'start' : el.align === 'right' ? 'end' : null) : null;
    const hx = axis(el.x, el.w, w0, W, fit, sx, lean);
    const hy = isText ? { ...axis(el.y, el.h, h0, H, fit, fit), size:el.h*fit, stretched: false } : axis(el.y, el.h, h0, H, fit, sy);
    const next = { ...el, x: hx.pos, y: hy.pos, w: hx.size, h: hy.size } as Element;
    if (next.type === 'image' && next.assetId && (hx.stretched || hy.stretched)) {
      const size = assetSize(next.assetId);
      if (size && el.type==='image') {
        const base = coverCrop(size.width,size.height,next.w,next.h)
        const old = coverCrop(size.width,size.height,el.w,el.h)
        const factor = Math.max(1,old.w / el.crop.w)
        const w=base.w/factor,h=base.h/factor
        next.crop = {w,h,x:Math.max(0,Math.min(1-w,el.crop.x+(el.crop.w-w)/2)),
          y:Math.max(0,Math.min(1-h,el.crop.y+(el.crop.h-h)/2))}
      }
    } else if (next.type === 'image' && !hx.stretched && !hy.stretched) {
      // Plain scaling keeps the crop.
    }
    if (next.type === 'shape' && (hx.stretched || hy.stretched) && !hx.stretched !== !hy.stretched) {
      // A band that spans one axis keeps its thickness proportional to the fit.
      if (hx.stretched) next.h = el.h * fit;
      if (hy.stretched) next.w = el.w * fit;
    }
    elements[id] = next;
  }
  for (const next of Object.values(elements)) {
    if (next.shadow) next.shadow = {...next.shadow, x:next.shadow.x*fit,y:next.shadow.y*fit,blur:next.shadow.blur*fit};
    if (next.blur) next.blur *= fit;
    if (next.type==='image' || next.type==='shape') next.radius *= fit;
    if (next.type==='image' && next.border) next.border = {...next.border,width:next.border.width*fit};
    if (next.type === 'text') next.fontSize = Math.max(0.1, Math.round(next.fontSize * fit * 10) / 10);
    if (next.type === 'line') next.width = next.width * fit;
    if (next.type === 'shape' && next.stroke) next.stroke = { ...next.stroke, width: next.stroke.width * fit };
  }
  return { ...snap, meta: { ...snap.meta, width: Math.round(W), height: Math.round(H) }, elements };
}
