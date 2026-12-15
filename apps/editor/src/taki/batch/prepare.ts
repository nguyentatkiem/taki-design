import { cloneElements, newId } from '../../doc/design'
import type { Asset, DesignSnapshot, TextElement } from '../../doc/types'
import { fontsVersion } from '../../fonts/fonts'
import { layoutText } from '../../text/layout'
import {coverCrop} from '../../canvas/cover'
import {builtInLookIndex, lookKey, type PhotoLook} from '../photo-looks'
import { labels } from '../catalog'
import { backgroundField,backgroundColor,cropPositions,type Selection,serial, checkRange, type Field, type Values } from './data'

const marker = /\{\{\s*([a-z][a-z0-9_]{0,30})\s*\}\}/gi
const reserved = new Set(['constructor', 'prototype', '__proto__'])

export type LayerBinding = { pattern: string; keys: string[]; lookField?: string }
export function findFields(source: DesignSnapshot, pageIds: string[]) {
  const bindings = new Map<string, LayerBinding>()
  const fields = new Map<string, Field>()
  const extra: Field[] = []
  let nextLayer = 0
  const isCertificate = source.meta.takiTemplate?.startsWith?.('cv:certificate')
  for (const pageId of pageIds) {
    for (const id of source.pages[pageId].elementIds) {
      const el = source.elements[id]
      if (el.hidden || el.locked) continue
      if (el.type==='image' || el.type==='qr') {
        const key=el.type+'-'+nextLayer++
        extra.push({key,label:(el.type==='image'?'Ảnh':'QR')+' · '+(el.name || 'Trang '+(pageIds.indexOf(pageId)+1)),kind:el.type,optional:true})
        if (el.type === 'image') {
          const lookField = 'look-' + key
          extra.push({key:lookField, label:'Hiệu ứng · '+(el.name || 'Ảnh trang '+(pageIds.indexOf(pageId)+1)), kind:'look', optional:true})
          bindings.set(id, {pattern:'', keys:[key], lookField})
        } else bindings.set(id,{pattern:'',keys:[key]})
        continue
      }
      if (el.type !== 'text') continue
      const pattern = typeof el.takiPattern === 'string' ? el.takiPattern : el.text
      const keys = [...new Set(Array.from(pattern.matchAll(marker), m => m[1].toLowerCase()))]
      if (keys.length && !keys.some(key => reserved.has(key))) {
        for (const key of keys) {
          let label = Object.hasOwn(labels, key) ? labels[key] : key
          if (isCertificate && key === 'date') label = 'Ngày cấp'
          if (source.meta.takiFieldLabels && Object.hasOwn(source.meta.takiFieldLabels, key)) label = source.meta.takiFieldLabels[key]
          fields.set(key, { key, label, optional: false })
        }
        bindings.set(id, { pattern, keys })
      } else {
        const pageName = pageIds.length > 1 ? 'Trang ' + (pageIds.indexOf(pageId) + 1) + ' · ' : ''
        const key = 'layer-' + nextLayer++
        extra.push({ key, label: pageName + (el.text.trim().slice(0, 48) || 'Lớp chữ trống'), optional: true })
        bindings.set(id, { pattern: '', keys: [key] })
      }
    }
  }
  extra.push(backgroundField)
  const required = [...fields.values()]
  return { bindings, required, extra, fields: [...required, ...extra] }
}

export type Prepared = { snapshot: DesignSnapshot; reduced: number[]; overflow: number[] }

// Keep text inside its original frame. Use the editor's own line measurement
// and only shrink an affected layer, never truncate a recipient's name.
function fit(el: TextElement, height: number) {
  const original = el.fontSize
  const available = Math.min(height - el.y, Math.max(el.h, el.lineHeight * original))
  function fits(fontSize: number) {
    const layout = layoutText({ ...el, fontSize }, fontsVersion())
    return layout.height <= available + 1 && layout.maxLineWidth <= el.w + 1
  }
  if (fits(original)) return 'ok'
  let lo = Math.min(original, Math.max(9, Math.ceil(original * .55)))
  let hi = Math.floor(original)
  if (!fits(lo)) return 'overflow'
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (fits(mid)) lo = mid
    else hi = mid - 1
  }
  el.fontSize = lo
  return 'reduced'
}

// Match the OpenTempl BulkPanel's group and connector remapping. The result
// remains in memory until the user explicitly creates an independent document.
export function prepareBatch(source: DesignSnapshot, pageIds: string[], bindings: Map<string, LayerBinding>,
  rows: Values[], start: number, images = new Map<string,Asset>(), choices:Selection={},
  looks:ReadonlyMap<string,PhotoLook>=builtInLookIndex): Prepared {
  const layerCount = pageIds.reduce((sum, id) => sum + source.pages[id].elementIds.length, 0)
  checkRange(start, rows.length, pageIds.length, layerCount)
  if (!rows.length || !pageIds.length) throw Error('Cần ít nhất một dòng và một trang nguồn.')
  const title = source.meta.title.slice(0, 110) + ' · ' + serial(start) + '–' + serial(start + rows.length - 1)
  const snapshot: DesignSnapshot = {
    meta: { ...source.meta, title, takiBatch: { start, pagesPerRow: pageIds.length } },
    pageOrder: [], pages: {}, elements: {}
  }
  const reduced = new Set<number>(), overflow = new Set<number>()
  rows.forEach((values, row) => {
    const groups = new Map<string, string>()
    for (const pageId of pageIds) {
      const page = source.pages[pageId]
      const originals = page.elementIds.map(id => source.elements[id])
      const copies = cloneElements(originals, groups)
      const id = newId()
      const name = serial(start + row) + (pageIds.length > 1 ? ' · Trang ' + (pageIds.indexOf(pageId) + 1) : '')
      snapshot.pageOrder.push(id)
      snapshot.pages[id] = { ...structuredClone(page), id, name, elementIds: copies.map(el => el.id) }
      const color=backgroundColor(values[backgroundField.key]??'')
      if(color)snapshot.pages[id].background={type:'solid',color}
      copies.forEach((copy, index) => {
        const binding = bindings.get(originals[index].id)
        const cell=binding&&values[binding.keys[0]]
        if (copy.type==='qr' && cell) copy.value=cell
        if (copy.type==='image' && binding && cell) {
          const asset=images.get(cell)
          if (asset) {
            const crop=coverCrop(asset.width,asset.height,copy.w,copy.h)
            const [x,y]=cropPositions[choices[binding.keys[0]]?.crop??'center']
            copy.assetId=asset.id;delete copy.takiSourceAssetId
            copy.crop={...crop,x:(1-crop.w)*x,y:(1-crop.h)*y}
          }
        }
        if (copy.type === 'image' && binding?.lookField) {
          const name = values[binding.lookField]?.trim()
          if (name) {
            const look = looks.get(lookKey(name))
            if (!look) throw Error('Không tìm thấy hiệu ứng “' + name + '”.')
            copy.filters = structuredClone(look.filters)
          }
        }
        if (copy.type === 'text') {
          if (binding && binding.keys.some(key => Object.hasOwn(values, key))) {
            const { pattern, keys } = binding
            if (keys.some(key => !Object.hasOwn(values, key))) throw Error('Thiếu dữ liệu cho một lớp chữ.')
            copy.text = pattern ? pattern.replace(marker, (_, key: string) => values[key.toLowerCase()]) : values[keys[0]]
            if (pattern) copy.takiPattern = pattern
            delete copy.runs
            const result = fit(copy, source.meta.height)
            if (result === 'reduced') reduced.add(row)
            if (result === 'overflow') overflow.add(row)
          }
          if (/\{\{[^}]*\}\}/.test(copy.text)) throw Error('Có lớp chữ còn biến chưa điền ở bản ' + serial(start + row) + '.')
        }
        snapshot.elements[copy.id] = copy
      })
    }
  })
  return { snapshot, reduced: [...reduced], overflow: [...overflow] }
}
