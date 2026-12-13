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
