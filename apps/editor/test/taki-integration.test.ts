import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { readFileSync, statSync } from 'node:fs'
import { TEMPLATES as classic, makeTemplate } from '../src/templates'
import { BASE_TEMPLATES, TEMPLATES } from '../src/vendor/canvix/src/lib/templates'
import { validFields, extractFieldKeys, parseCsv, csvToFieldRows } from '../src/vendor/canvix/src/lib/templates/fields'
import { toOpenTempl } from '../src/taki/canvix-adapter'
import { DesignDoc } from '../src/doc/design'
import { writeTavlaFile, readTavlaFile } from '../src/export/tavlaFile'

describe('TAKI DESIGN • hai nguồn đã khóa', () => {
  it('kiểm kê gốc, kiểm tra trùng mã và tài nguyên', () => {
    const get = (s:string) => JSON.parse(readFileSync('public/templates/' + s + '.json', 'utf8'))
    const idx = get('index')
    const packed = Object.keys(idx.vibes).flatMap(get)
    expect(packed.map(t=>t.id).sort()).toEqual(idx.templates.map((t:any)=>t.id).sort())
    const ot = [...classic, ...packed]
    const ids = new Set(ot.map(t=>t.id))
    const assets = new Set(Array.from(JSON.stringify(ot).matchAll(/"assetId":"lib:([^"]+)"/g), m=>m[1]))
    for (const path of assets) expect(statSync('public/library/' + path).size).toBeGreaterThan(0)
    expect([classic.length, packed.length, ids.size, assets.size]).toEqual([46,337,383,140])
    expect(ot.reduce((n,t)=>n+t.pages.length,0)).toBe(741)
    expect(BASE_TEMPLATES.filter(t=>ids.has(t.slug)).map(t=>t.slug).sort()).toEqual(['business-card','linkedin-banner'])
    expect(new Set([...ot.map(t=>'ot:'+t.id), ...BASE_TEMPLATES.map(t=>'cv:'+t.slug)]).size).toBe(505)
  })

  it('chuyển mọi thiết kế Canvix qua makeTemplate, bảo toàn số trang và lớp', async () => {
    let pages=0, count=0
    const kinds = new Set<string>()
    const flags: Record<string, number> = {}
    expect(TEMPLATES.length).toBe(366)
    for (const t of TEMPLATES) {
      const before = JSON.stringify(t)
      const {def,warnings} = toOpenTempl(t)
      for (const reason of warnings) flags[reason] = (flags[reason] ?? 0) + 1
      const {snapshot:s} = await makeTemplate(def).build()
      expect([s.meta.width,s.meta.height,s.pageOrder.length]).toEqual([t.width,t.height,t.pages.length])
      pages += s.pageOrder.length
      const els = Object.values(s.elements)
      expect(els.length).toBe(t.pages.reduce((n,p)=>n+p.elements.length,0))
      count += els.length
      t.pages.forEach((p,i)=>{
        const ids = s.pages[s.pageOrder[i]].elementIds
        expect(ids.length).toBe(p.elements.length)
        p.elements.forEach((e,j)=>{
          kinds.add(e.type)
          const v = s.elements[ids[j]]
          if (![v.x,v.y,v.w,v.h,v.rotation,v.opacity].every(Number.isFinite)) throw Error(t.slug)
          if (e.type === 'text' && (v.type !== 'text' || v.text !== e.text)) throw Error(t.slug)
        })
      })
      expect(JSON.stringify(t)).toBe(before)
    }
    console.log('CV', { pages, count, flags })
    expect([pages,count,kinds.size]).toEqual([426,5097,8])
  })

  it('điền CSV tiếng Việt cho từng kiểu phối, lưu và mở lại bằng Yjs và TAVLA1', async () => {
    let n=0
    for (const t of TEMPLATES.filter(t=>t.fields?.length)) {
      const before=JSON.stringify(t)
      const keys=validFields(t.fields)!.map(f=>f.key)
      expect(extractFieldKeys(t.pages).sort()).toEqual([...keys].sort())
      const names=['Nguyễn, Hà','Đặng Ánh']
      const csv=[keys.join(','),...names.map(name=>keys.map(k=>'"'+name+' '+k+'"').join(','))].join('\r\n')
      const {rows,missing}=csvToFieldRows(parseCsv(csv),keys)
      expect(missing).toEqual([])
      expect(rows.length).toBe(2)
      for (const row of rows) {
        const {def}=toOpenTempl(t,row)
        const {snapshot,assets}=await makeTemplate(def).build()
        const doc=new DesignDoc(), copy=new DesignDoc()
        try {
          doc.load(snapshot,assets)
          const file=await writeTavlaFile(doc)
          const parsed=readTavlaFile(new Uint8Array(await file.arrayBuffer()))!
          Y.applyUpdate(copy.ydoc,parsed.update)
          const reopened=copy.toSnapshot()
          expect(reopened.pageOrder).toEqual(snapshot.pageOrder)
          const text=Object.values(reopened.elements).filter(e=>e.type==='text').map(e=>e.text).join('\n')
          for (const k of keys) expect(text).toContain(row[k])
          expect(text).not.toContain('{{')
          n++
        } finally { doc.destroy();copy.destroy() }
      }
      expect(JSON.stringify(t)).toBe(before)
    }
    expect(n).toBe(72)
  })
})
