import {expect,it} from 'vitest'
import {coverCrop,zoomCrop} from '../src/canvas/cover'
import {NO_FILTERS} from '../src/doc/factory'
import {combinedFilters,filtersActive} from '../src/render/paint'
import {backgroundField,mapRows,type Choice,type Field} from '../src/taki/batch/data'

it('keeps legacy looks at full strength and scales only the preset contribution',()=>{
  const look={...NO_FILTERS,preset:'Fika',brightness:10}
  expect(combinedFilters(look).brightness).toBe(14)
  expect(combinedFilters({...look,presetStrength:25}).brightness).toBe(11)
  expect(combinedFilters({...look,presetStrength:0}).brightness).toBe(10)
  expect(filtersActive({...NO_FILTERS,sharpen:45})).toBe(true)
  expect(filtersActive({...NO_FILTERS,preset:'Fika',presetStrength:0})).toBe(false)
})
it('zooms about the current center and clamps to the photo on zoom out',()=>{
  const base=coverCrop(1200,800,400,400)
  const crop=zoomCrop(base,base,2)
  expect(crop.w).toBeCloseTo(1/3)
  expect(crop.x+crop.w/2).toBeCloseTo(.5)
  expect(zoomCrop(base,{x:0,y:0,w:crop.w,h:crop.h},1)).toEqual({...base,x:0})
  expect(zoomCrop(base,base,50).h).toBe(.2)
})
it('formats Vietnamese per field without changing source cells, image paths, or QR payloads',()=>{
  const table={headers:['Nội dung'],rows:[['  đẶNG mỹ-lINH  '],['']],lines:[2,4]}
  const fields:Field[]=[{key:'name',label:'Tên',optional:false},{key:'photo',label:'Ảnh',kind:'image',optional:true},{key:'qr',label:'QR',kind:'qr',optional:true}]
  const choice:Choice={column:':Nội dung',value:'',format:{casing:'title',trim:true,prefix:'HV ',suffix:'!'}}
  const result=mapRows(table,fields,{name:choice,photo:choice,qr:choice},false)
  expect(result.values[0]).toEqual({name:'HV Đặng Mỹ-Linh!',photo:table.rows[0][0],qr:table.rows[0][0]})
  expect(result.values[1].name).toBe('')
  expect(result.problems.filter(p=>p.row===1)).toHaveLength(3)
  expect(table.rows[0][0]).toBe('  đẶNG mỹ-lINH  ')
  const long=mapRows(table,[fields[0]],{name:{...choice,format:{prefix:'X'.repeat(500)}}},false)
  expect(long.problems.some(p=>p.reason.includes('500'))).toBe(true)
})

it('flags the source row of an invalid background color and accepts short or full hex',()=>{
  const mapped=mapRows({headers:['Màu'],rows:[[' #AbC '],['xanh'],['#242D54']],lines:[2,5,6]},
    [backgroundField],{[backgroundField.key]:{column:':Màu',value:''}},false)
  expect(mapped.problems).toEqual([{row:1,field:'Màu nền trang',reason:'Mã màu cần có dạng #RGB hoặc #RRGGBB.'}])
})
