import {describe,expect,it} from 'vitest'
import {hasWords,keepsData,lookup,translateLocally} from './language'
import vietnamese from './vietnamese-templates.json'

describe('local design translation',()=>{
  it('provides a data-preserving local suggestion for every TAKI catalogue phrase',()=>{
    for(const [vi,en] of Object.entries(vietnamese))expect(lookup(vi,'vi'),vi).toBe(en)
  })
  it('recognises phrases in both directions and keeps outer whitespace',()=>{
    expect(lookup('  Due {{due_date}} ','en')).toBe('  Hạn {{due_date}} ')
    expect(lookup('Hạn {{due_date}}','vi')).toBe('Due {{due_date}}')
    expect(lookup('AI cho đội\nbán hàng','vi')).toBe('AI for\nsales teams')
    expect(lookup('Xe điện trên sao Hỏa XYZ','vi')).toBeUndefined()
  })
  it('guards tokens, duplicate variables, numeric data, contacts and line breaks',()=>{
    const text='{{a}} {{a}}\nhttps://taki.vn 13/12/2026 20% @team a@b.vn'
    expect(keepsData(text,text.replace(' {{a}}',''))).toBe(false)
    for(const token of ['\n','https://taki.vn','13/12/2026','20%','@team','a@b.vn'])expect(keepsData(text,text.replace(token,''))).toBe(false)
    expect(keepsData('Lỗ -12.50 USD','Loss 12.50 USD')).toBe(false)
    expect(keepsData('Giá 35 EUR','Price 35 USD')).toBe(false)
    for(const value of ['{{date}}','720.000đ','https://taki.vn', '=SUM(A1:B1)'])expect(hasWords(value)).toBe(false)
  })
  it('passes only translatable text to a local engine and reuses previous phrases',async()=>{
    const seen:string[]=[]
    const native={destroy(){},async translate(s:string){seen.push(s);return 'Review the draft'}}
    const text='Rà bản nháp ZZX {{name}}\nRà bản nháp ZZX 11/12/2026'
    expect(await translateLocally(text,'vi',native,new AbortController().signal,new Map())).toBe('Review the draft {{name}}\nReview the draft 11/12/2026')
    expect(seen).toEqual(['Rà bản nháp ZZX'])
  })
})
