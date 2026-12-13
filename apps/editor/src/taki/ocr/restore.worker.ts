import { fillMasked, maskFromRects, type Rect } from '../../generate/localPixels'

self.onmessage = (event: MessageEvent<{pixels:ImageData; boxes:Rect[]}>) => {
  const {pixels, boxes} = event.data
  const mask = maskFromRects(pixels.width, pixels.height, boxes, r => Math.min(5, Math.max(1, r.h * .06)))
  fillMasked(pixels, mask)
  self.postMessage(pixels, {transfer:[pixels.data.buffer]})
}
