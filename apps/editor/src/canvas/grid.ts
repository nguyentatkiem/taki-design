import type { Rect } from '../lib/geom'

// Prefer nearly square cells of objects, adapting columns and gutters to the page.
// A failed fit leaves positions and object sizes untouched.
export function fitGrid(boxes: Rect[], bounds: Rect, page: {w:number; h:number}) {
  if (!boxes.length) return null
  const cellW = Math.max(...boxes.map(box=>box.w))
  const cellH = Math.max(...boxes.map(box=>box.h))
  if (cellW<=0 || cellH<=0 || page.w<cellW || page.h<cellH) return null
  const minCols = Math.ceil(boxes.length / Math.floor(page.h/cellH))
  const maxCols = Math.min(boxes.length, Math.floor(page.w/cellW))
  if (minCols>maxCols) return null
  const cols = Math.min(maxCols,Math.max(minCols,Math.ceil(Math.sqrt(boxes.length))))
  const rows = Math.ceil(boxes.length/cols)
  const gap = Math.max(0,Math.min(
    Math.min(cellW,cellH)*0.12,
    cols>1 ? (page.w-cols*cellW)/(cols-1) : Infinity,
    rows>1 ? (page.h-rows*cellH)/(rows-1) : Infinity
  ))
  const width = cols*cellW+(cols-1)*gap
  const height = rows*cellH+(rows-1)*gap
  const x = Math.max(0,Math.min(page.w-width, bounds.x+(bounds.w-width)/2))
  const y = Math.max(0,Math.min(page.h-height, bounds.y+(bounds.h-height)/2))
  return boxes.map((box,i)=>({
    x:x+(i%cols)*(cellW+gap)+(cellW-box.w)/2,
    y:y+Math.floor(i/cols)*(cellH+gap)+(cellH-box.h)/2,
  }))
}
