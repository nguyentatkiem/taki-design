import {expect,it} from 'vitest'
import {pickTurn} from '../src/taki/assistant/approval'
import type {Turn} from '../src/taki/assistant/thread'
import {describePixels,distance} from '../src/taki/visual-search'
import {localActions,structuralOption,applyOption} from '../src/taki/assistant/structure'
import {DesignDoc} from '../src/doc/design'
import {makeText} from '../src/doc/factory'

const today=new Date(2027,0,1,8),yesterday=new Date(2026,11,31,22)
const turn=(id:string,day?:Date):Turn=>({id,prompt:'',answer:'',page:'p',options:['A','B'],time:yesterday.getTime(),approved:1,approvedAt:day?.getTime()})
it('resolves yesterday by approval time across a year boundary and prefers the latest matching approval',()=>{
 const recent=turn('recent',today),older=turn('older',yesterday),legacy=turn('legacy')
 expect(pickTurn('Dùng phương án hôm qua',[recent,legacy],recent,today)).toBeUndefined()
 expect(pickTurn('Dùng phương án 1 hôm qua',[recent,older],recent,today)).toEqual({entry:older,index:0})
 expect(pickTurn('Dùng phương án đã duyệt',[recent,older],undefined,today)?.entry).toBe(recent)
})
it('ranks layout independently from a matching palette and detects malformed signatures',()=>{
 const make=(flip:boolean)=>describePixels(Uint8Array.from({length:768},(_,n)=>(Math.floor(n/48)<8)!==flip?240:24),1)
 const a=make(false),b=make(true)
 expect(distance(a,a,'balanced')).toBe(0)
 expect(distance(a,b,'layout')).toBeGreaterThan(distance(a,b,'color'))
 expect(()=>describePixels(new Uint8Array(1),1)).toThrow()
})
it('requires a unique anchor and groups selected editable native layers atomically',()=>{
 const d=new DesignDoc(),p=d.addPage()
 const fee=makeText({name:'Học phí',text:'3 triệu'}),date=makeText({name:'Lịch học'}),logo=makeText({name:'Logo TAKI'})
 d.addElements(p,[fee,date,logo])
 try{
   const q='Thêm nút “Đăng ký” dưới học phí, gom hai dòng thành một nhóm'
   const ops=localActions(q,[fee,date],[fee.id,date.id])
   expect(ops).toEqual([{kind:'button',label:'Đăng ký',afterId:fee.id},{kind:'group',ids:[fee.id,date.id]}])
   expect(()=>localActions(q,[fee,makeText({name:'Học phí khác'})],[])).toThrow('vị trí')
   expect(()=>structuralOption([{kind:'group',ids:[fee.id,logo.id]}],q,d.snapshot,p,[fee,date,logo],[])).toThrow()
   const option=structuralOption([ops[1]],'Gom hai lớp',d.snapshot,p,[fee,date],[])
   applyOption(d,option)
   expect(d.snapshot.elements[fee.id].groupId).toBeTruthy()
   expect(d.snapshot.elements[date.id].groupId).toBe(d.snapshot.elements[fee.id].groupId)
   d.undo.undo();expect(d.snapshot.elements[fee.id].groupId).toBeUndefined()
 }finally{d.destroy()}
})
