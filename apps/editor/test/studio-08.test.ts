import {describe, expect, it} from 'vitest'
import {expandMask} from '../src/tools/subject'
import {BUSINESS_VN} from '../src/templates/vn-business'
import {catalog, initialValues, labels} from '../src/taki/catalog'

describe('Vietnamese business templates',()=>{
  it('indexes 10 collections of 10 distinct designs',()=>{
    expect(new Set(BUSINESS_VN.map(x=>x.def.name)).size).toBe(100)
    expect(new Set(BUSINESS_VN.map(x=>x.record.key)).size).toBe(100)
    const groups=new Set(BUSINESS_VN.map(x=>x.record.group))
    expect(groups.size).toBe(10)
    for(const group of groups)expect(BUSINESS_VN.filter(x=>x.record.group===group)).toHaveLength(10)
  })
  it('keeps editable elements across all 140 pages including 20 multi-page designs',()=>{
    const pages=BUSINESS_VN.flatMap(x=>x.def.pages)
    expect(pages).toHaveLength(140)
    expect(BUSINESS_VN.filter(x=>x.def.pages.length===3)).toHaveLength(20)
    for(const p of pages){
      expect(p.elements.some(e=>e.type==='text')).toBe(true)
      expect(p.elements.some(e=>e.type==='shape')).toBe(true)
      expect(p.elements.every(e=>e.w>0&&e.h>0)).toBe(true)
    }
  })
  it('supplies localized defaults and matching quick-fill fields for every design',()=>{
    for(const {def,record} of BUSINESS_VN){
      const card=catalog.find(c=>c.key===record.key)!
      expect(card.pages).toBe(def.pages.length)
      expect(card.fields.length).toBeGreaterThan(0)
      expect(card.fields).toEqual(record.fields)
      const defaults=initialValues(card)
      for(const field of card.fields){
        expect(labels[field]).toBeTruthy()
        expect(defaults[field]).toBeTruthy()
        expect(def.pages.some(p=>p.elements.some(e=>e.type==='text'&&e.takiPattern?.includes('{{'+field+'}}')))).toBe(true)
      }
    }
  })
})

describe('Local subject mask',()=>{
  it('keeps the edges and interpolates a soft boundary for a wide photo',()=>{
    const mask=Uint8ClampedArray.from({length:320*320},(_,i)=>i%320<160?0:255)
    const expanded=expandMask(mask,641,3,50)
    expect(expanded).toHaveLength(641*3)
    for(const offset of [0,641,1282]){
      expect(expanded[offset]).toBe(0)
      expect(expanded[offset+320]).toBe(128)
      expect(expanded[offset+640]).toBe(255)
    }
  })
  it('adjusts the threshold without mutating model output',()=>{
    const mask=new Uint8ClampedArray(320*320).fill(128)
    expect(expandMask(mask,1,1,10)[0]).toBe(255)
    expect(expandMask(mask,1,1,90)[0]).toBe(0)
    expect(mask.every(v=>v===128)).toBe(true)
  })
})
