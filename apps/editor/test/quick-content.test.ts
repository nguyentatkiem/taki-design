import {expect,it} from 'vitest'
import {readFileSync} from 'node:fs'
import {catalog,fieldLabel,initialValues,resolveCard,validateCardFields,type Pack,type Style} from '../src/taki/catalog'
import fields from '../src/taki/quick-defaults.json'

it('điền đúng lớp trong toàn bộ mẫu bổ sung ở mọi kiểu phối và ngôn ngữ',()=>{
  let styles=0,templates=0
  for(const card of catalog){
    if(!Object.hasOwn(fields,card.key)) continue
    templates++
    const defaults=initialValues(card),original=initialValues(card,true)
    validateCardFields(card,defaults)
    validateCardFields(card,original)
    for(const key of card.fields) expect(fieldLabel(card,key)).not.toBe(key)
    const pack:Pack=JSON.parse(readFileSync('pilot-public/packs/'+card.pack+'.json','utf8'))
    for(const style of Object.keys(pack) as Style[]){
      styles++
      for(const inSource of [false,true]){
        const edits=Object.fromEntries(card.fields.map((key,i)=>[key,'Nguyễn Hoàng Minh Phương · Chương trình giáo dục cộng đồng '+i]))
        const output=resolveCard(card,style,edits,pack,inSource)
        const bound=new Set<string>()
        for(const layer of output.pages.flatMap(p=>p.elements)){
          if(layer.type!=='text'||!layer.takiPattern?.startsWith('{{q_')) continue
          const key=layer.takiPattern.slice(2,-2)
          expect(layer.text).toBe(edits[key])
          bound.add(key)
        }
        expect([...bound].sort()).toEqual([...card.fields].sort())
      }
    }
  }
  expect([templates,styles]).toEqual([493,713])
})
