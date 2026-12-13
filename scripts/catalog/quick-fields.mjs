import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const sourceText = el => el.originalText ?? el.text

export function addQuickFields(card, definitions, curated) {
  if(card.fields.length) return []
  const layers=definitions.base.pages.flatMap(p=>p.elements).filter(el=>el.type==='text'&&!el.hidden)
  const candidates=layers.filter(el=>el.text?.trim() && el.text.length<=500 && sourceText(el).length<=500 &&
    /\p{L}{2}/u.test(el.text) && !/^\s*\d+\s*$/u.test(el.text))
  const unique=new Map()
  for(const el of candidates.toSorted((a,b)=>b.fontSize-a.fontSize)){
    if(!unique.has(sourceText(el))) unique.set(sourceText(el),el)
  }
  const picks = curated ?? [...unique].slice(0,5).map(([source,el],i)=>[source,
    i===0?'Tiêu đề':el.text.includes('@')?'Thông tin liên hệ':'Nội dung '+(i+1)])
  const prefix='q_'+createHash('sha256').update(card.key).digest('hex').slice(0,12)+'_'
  const fields=picks.map(([source,label],i)=>{
    const el=layers.find(x=>sourceText(x)===source)
    assert.ok(el && el.text.trim() && el.text.length<=500,card.key+' · '+label)
    return {key:prefix+(i+1),label,value:el.text,source}
  })
  for(const def of Object.values(definitions)){
    const found=new Set()
    for(const el of def.pages.flatMap(page=>page.elements)){
      if(el.type!=='text'||el.hidden)continue
      const field=fields.find(f=>f.source===sourceText(el))
      if(field){el.takiPattern='{{'+field.key+'}}';found.add(field.key)}
    }
    assert.equal(found.size,fields.length,card.key+' · kiểu phối thiếu trường')
  }
  card.fields=fields.map(f=>f.key)
  return fields
}
