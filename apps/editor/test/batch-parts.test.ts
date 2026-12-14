import {describe,expect,it} from 'vitest'
import {BatchSizeError,exportParts} from '../src/taki/batch/parts'
import {checkFileNames,problemReport} from '../src/taki/batch/output'
import {editTableRow,readTable} from '../src/taki/batch/data'

describe('Chia phần khi xuất',()=>{
  it('thu nhỏ phần vượt dung lượng, giữ nguyên số đầu và chỉ ghi nhận phần đã lưu',async()=>{
    const written:number[][]=[],attempts:number[][]=[]
    const saved=await exportParts({offset:3,count:17,limit:10,all:true,signal:new AbortController().signal,
      exportPart:async(a,b)=>{attempts.push([a,b]);if(b-a>3)throw new BatchSizeError();return true},
      onSaved:(end,limit)=>written.push([end,limit])})
    expect(saved).toBe(true)
    expect(attempts.slice(0,3)).toEqual([[3,13],[3,8],[3,6]])
    expect(written).toEqual([[6,3],[9,3],[12,3],[15,3],[17,3]])
  })
  it('hủy hoặc lỗi phần sau giữ đúng vị trí tiếp tục',async()=>{
    const controller=new AbortController(),saved:number[]=[]
    const opts={offset:2,count:9,limit:3,all:true,signal:controller.signal,onSaved:(end:number)=>saved.push(end)}
    expect(await exportParts({...opts,exportPart:async a=>a===2})).toBe(false)
    expect(saved).toEqual([5])
    await expect(exportParts({...opts,offset:5,exportPart:async()=>{throw Error('Hết dung lượng')}})).rejects.toThrow('Hết dung lượng')
    expect(await exportParts({...opts,offset:5,all:false,exportPart:async()=>true})).toBe(true)
    expect(saved).toEqual([5,8])
    controller.abort()
    await expect(exportParts({...opts,offset:8,exportPart:async()=>true})).rejects.toThrow()
    expect(saved).toEqual([5,8])
  })
  it('báo lỗi khi một bản riêng lẻ vượt giới hạn',async()=>{
    let attempts=0
    await expect(exportParts({offset:5,count:6,limit:100,all:true,signal:new AbortController().signal,
      exportPart:async()=>{attempts++;throw new BatchSizeError('Quá lớn')},onSaved:()=>{throw Error('Đã ghi sai')}})).rejects.toThrow('Quá lớn')
    expect(attempts).toBe(1)
  })
})

describe('Chẩn đoán dữ liệu',()=>{
  it('báo cả hai đầu của tên trùng, số dòng nguồn và tên bị thiếu',()=>{
    const table={headers:['Mã'],rows:[['Hà'],[''],['HÀ'],['hà']],lines:[2,5,8,9]}
    const {problems}=checkFileNames(table,'{Mã}')
    expect(problems.map(p=>p.row).sort()).toEqual([0,1,2,3])
    const csv=problemReport(table,[...problems,{row:0,field:'=HYPERLINK()',reason:'Dấu "nháy"'}])
    expect(csv).toContain('"8","Tên tệp PNG"')
    expect(csv).toContain(`"'=HYPERLINK()","Dấu ""nháy"""`)
  })
  it('sửa một dòng có xuống hàng và dấu nháy, giữ dòng nguồn',()=>{
    const table=readTable('Tên;Mã\nA;01\n\nB;02',';')
    const edit=editTableRow(table,1,['Chữ; "mới"\nx','02'],';')
    expect(readTable(edit.raw,';').rows).toEqual(edit.table.rows)
    expect(edit.table.lines).toEqual([2,4])
    expect(table.rows[1]).toEqual(['B','02'])
  })
})
