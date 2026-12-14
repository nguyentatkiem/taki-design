import {it, expect} from 'vitest'
import {NO_FILTERS, makeImage} from '../src/doc/factory'
import {DesignDoc} from '../src/doc/design'
import {findFields, prepareBatch} from '../src/taki/batch/prepare'
import {mapRows, type Field} from '../src/taki/batch/data'
import {builtInLooks, indexLooks, lookKey, savePhotoLook} from '../src/taki/photo-looks'

const blue = {name:'Xanh đậm', filters:{...NO_FILTERS, preset:'Fika', presetStrength:30, sharpen:46}}
const looks = indexLooks([blue])

it('matches Vietnamese names with case, combining accents and surrounding spaces', () => {
  expect(looks.get(lookKey('  XANH ĐẬM '.normalize('NFD')))).toEqual(blue)
  expect(looks.get(lookKey('gốc'))?.filters).toEqual(NO_FILTERS)
  expect(builtInLooks.find(look => look.name === 'Silver')?.filters.preset).toBe('Silver')
})

it('protects built-in names and requires a nonempty bounded name', async () => {
  for (const name of ['silVER',' GỐC '.normalize('NFD')])
    await expect(savePhotoLook(name, NO_FILTERS)).rejects.toThrow('có sẵn')
  for (const name of ['  ','a'.repeat(65)])
    await expect(savePhotoLook(name, NO_FILTERS)).rejects.toThrow('64')
})

it('reports unknown names for their row and leaves blank effect cells optional', () => {
  const table={headers:['Hiệu ứng'],rows:[[''],[' SILVER '],['xanh đậm'],['không có']],lines:[2,4,5,6]}
  const field:Field={key:'look',label:'Ảnh lớp',kind:'look',optional:true}
  const result=mapRows(table,[field],{look:{column:':Hiệu ứng',value:''}},false,looks)
  expect(result.blanks).toBe(0)
  expect(result.problems).toEqual([{row:3,field:'Ảnh lớp',reason:'Không tìm thấy hiệu ứng “không có”.'}])
})

it('applies each look independently while preserving geometry, locked layers and source filters', () => {
  const doc=new DesignDoc()
  const page=doc.addPage()
  const crop={x:.1,y:.2,w:.5,h:.6}
  const first=makeImage({name:'Một',assetId:'original',crop,filters:{...NO_FILTERS,brightness:24}})
  const second=makeImage({name:'Hai',assetId:'other',filters:{...NO_FILTERS,contrast:50}})
  const locked=makeImage({name:'Khóa',assetId:'third',locked:true})
  doc.addElements(page,[first,second,locked])
  const source=doc.toSnapshot()
  const {bindings}=findFields(source,[page])
  expect(bindings.has(locked.id)).toBe(false)
  const a=bindings.get(first.id)!.lookField!, b=bindings.get(second.id)!.lookField!
  const result=prepareBatch(source,[page],bindings,[{[a]:'Xanh đậm',[b]:'Gốc'},{[a]:'',[b]:'Silver'}],1,undefined,{},looks)
  const images=Object.values(result.snapshot.elements).filter(el=>el.type==='image')
  expect(images[0]).toMatchObject({assetId:'original',crop,filters:blue.filters})
  expect(images[1].filters).toEqual(NO_FILTERS)
  expect(images[2].filters).toEqual(locked.filters)
  expect(images[3].filters).toEqual(first.filters)
  expect(images[4].filters.preset).toBe('Silver')
  expect(images[0].filters).not.toBe(blue.filters)
  expect(source.elements[first.id]).toEqual(first)
  expect(()=>prepareBatch(source,[page],bindings,[{[a]:'Thiếu'}],1)).toThrow('Không tìm thấy')
  doc.destroy()
})
