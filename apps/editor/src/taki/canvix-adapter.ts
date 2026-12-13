// TAKI DESIGN • thử nghiệm chuyển cấu trúc cho bộ Canvix đã khóa.
// Bộ chuyển đổi dùng cho các mẫu Canvix đã đóng gói.
import type { Element, Fill } from '../doc/types'
import { makeLine, makeShape, makeText } from '../doc/factory'
import type { TemplateDef as OtTemplate } from '../templates'
import type { AnyElement, Background, GradientFill } from '../vendor/canvix/src/lib/types'
import { starPointsEx, stretchPts } from '../vendor/canvix/src/lib/shapes'
import type { TemplateDef as CvTemplate } from '../vendor/canvix/src/lib/templates'
import { fillTemplateFields } from '../vendor/canvix/src/lib/templates/fields'

export function toOpenTempl(t: CvTemplate, values: Record<string, string> = {}) {
  const warnings = new Set<string>()
  const pages = fillTemplateFields(structuredClone(t.pages), values)
  const paint = (f: Background | GradientFill): Fill => {
    if (f.type === 'solid') return { type: 'solid', color: f.color }
    // Hai renderer tính độ dài gradient theo hai hệ tọa độ khác nhau.
    warnings.add('CHECK_GRADIENT_BOUNDS')
    const stops = [{ offset: 0, color: f.from }, { offset: 1, color: f.to }]
    return f.type === 'radial' ? { type: 'radial', stops } :
      { type: 'linear', angle: (f.angle + 90 + 360) % 360, stops }
  }
  const convert = (e: AnyElement): Element => {
    if (e.shadow?.enabled || e.locked) throw new Error('Unsupported effect or lock ' + e.id)
    const a = e.rotation * Math.PI / 180
    const centered = e.type === 'ellipse' || e.type === 'star'
    const w = e.type === 'line' ? Math.max(12, e.width) : e.width
    const h = e.type === 'line' ? Math.max(24, e.strokeWidth) : e.height
    const dx = w / 2, dy = e.type === 'line' ? 0 : h / 2
    const base = {
      x: centered ? e.x : e.x + dx * Math.cos(a) - dy * Math.sin(a) - w / 2,
      y: centered ? e.y : e.y + dx * Math.sin(a) + dy * Math.cos(a) - h / 2,
      w, h, rotation: e.rotation, opacity: e.opacity, hidden: !e.visible, locked: e.locked
    }
    switch (e.type) {
      case 'text':
        if (e.fontSize <= 0 || e.spans?.length || e.curve) throw new Error('Unsupported text ' + e.id)
        return makeText({ ...base, text: e.text, fontFamily: e.fontFamily, fontSize: e.fontSize,
          fontWeight: e.bold ? 700 : 400, italic: e.italic, underline: e.underline, strike: e.strike,
          uppercase: e.uppercase, color: e.fill, lineHeight: e.lineHeight, align: e.align,
          letterSpacing: 1000 * e.letterSpacing / e.fontSize,
          gradient: e.fillGradient ? paint(e.fillGradient) : null })
      case 'sticker':
        if (e.svg || !e.char) throw new Error('Unsupported sticker ' + e.id)
        warnings.add('CHECK_EMOJI_FONT')
        return makeText({ ...base, text: e.char, fontFamily: 'Noto Color Emoji', fontSize: e.fontSize,
          lineHeight: 1, align: 'center', name: 'Nhãn dán' })
      case 'line':
        return makeLine({ ...base, color: e.stroke, width: e.strokeWidth,
          dash: e.dashed ? 'dash' : 'solid', start: e.arrowStart ? 'arrow' : 'none',
          end: e.arrowEnd ? 'arrow' : 'none' })
      case 'rect': case 'ellipse': case 'triangle': case 'star': case 'path': {
        const path = e.type === 'star' ? 'M' +
          stretchPts(starPointsEx(e.numPoints ?? 5, e.innerRatio), 0, 0, 100, 100)
            .map(([x,y]) => x + ' ' + y).join(' L') + ' Z' : e.pathData
        if (e.type === 'path' && !path) throw new Error('Missing path')
        return makeShape(e.type === 'star' ? 'path' : e.type, {
          ...base, ...(path ? { path, w0: 100, h0: 100 } : {}),
          radius: e.cornerRadius, fill: e.fillGradient ? paint(e.fillGradient) : {type:'solid', color:e.fill},
          stroke: e.strokeWidth ? {color:e.stroke, width:e.strokeWidth, dash:'solid'} : null
        })
      }
      default: throw new Error('Unsupported element ' + e.type)
    }
  }
  const def: OtTemplate = {
    id: 'cv:' + t.slug, name: t.name, category: t.category, width: t.width, height: t.height,
    pages: pages.map(p => ({ background: paint(p.background), elements: p.elements.map(convert) }))
  }
  t.pages.forEach((page, p) => page.elements.forEach((source, i) => {
    const layer = def.pages[p].elements[i]
    if (source.type === 'text' && layer.type === 'text' && source.text.includes('{{')) {
      layer.takiPattern = source.text
    }
  }))
  return {def, warnings:[...warnings]}
}
