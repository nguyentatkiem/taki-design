import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest'
import {DesignDoc} from '../src/doc/design'
import {makeText,makeImage} from '../src/doc/factory'
import {scopeLayers,checkEdits,offlineEdits,applyEdits} from '../src/taki/assistant/edits'
import {campaignFormat} from '../src/taki/assistant/formats'
import {columnHints,safeHints} from '../src/taki/batch/assist'
import {mapRows,type Field} from '../src/taki/batch/data'
function fixture(){
  const doc=new DesignDoc();doc.setMeta({id:'m',width:1080,height:1080,title:'Đào tạo'})
  const p=doc.addPage()
  for(const e of [makeText({id:'t',text:'Khai giảng',name:'Tiêu đề',w:580,h:135}),makeText({id:'name',text:'Hà An',name:'Tên người nhận'}),makeImage({id:'photo',name:'Ảnh giảng viên',w:240,h:320}),makeImage({id:'locked',name:'Logo TAKI',locked:true})])doc.addElement(p,e)
  return {doc,p}
}
describe('Trợ lý và chiến dịch 3.0',()=>{
  // The browser workflow checks actual font layout. Unit tests only need stable glyph metrics.
  beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({measureText:(s:string)=>({width:[...s].length*8})})})}))
  afterAll(()=>vi.unstubAllGlobals())
  it.each([
    ['Đổi chữ thành “Khai giảng tháng mới”','text','Khai giảng tháng mới'],
    ['Viết tiêu đề “Học AI cùng TAKI”','text','Học AI cùng TAKI'],
    ['Sửa thành “Tuyển sinh”','text','Tuyển sinh'],
    ['Đổi màu #123456','color','#123456'],
    ['Dùng màu #1756F5','color','#1756F5'],
    ['Đặt cỡ chữ 48','fontSize',48],
    ['Dùng font 64','fontSize',64],
    ['Căn giữa tiêu đề','x',250],
    ['Canh giữa chữ','x',250],
    ['Phóng ảnh 25%','w',300],
  ])('%s',(prompt,property,value)=>{
    const {doc,p}=fixture()
    try{const source=doc.toSnapshot(),ids=[property==='w'?'photo':'t']
      const scope=scopeLayers(source,p,'selected',ids)
      const changes=checkEdits(offlineEdits(String(prompt),scope,1080),source,scope)
      expect(changes[ids[0]]).toHaveProperty(String(property),value)
      applyEdits(doc,changes);doc.undo.undo();expect(doc.toSnapshot().elements).toEqual(source.elements)
    }finally{doc.destroy()}
  })
  it('bảo vệ logo, người nhận, URL, giá và ảnh ngoài lựa chọn',()=>{
    const {doc,p}=fixture()
    try{doc.updateElement('t',{text:'Giá 500.000 tại https://taki.vn'})
      const s=doc.toSnapshot(),layers=scopeLayers(s,p,'page',[])
      for(const change of [{id:'locked',x:3},{id:'name',text:'Mai'},{id:'t',text:'Giá 600.000 tại https://taki.vn'},{id:'photo',assetId:'unknown'}])expect(()=>checkEdits([change],s,layers)).toThrow()
    }finally{doc.destroy()}
  })
  it('đổi giá bản chính cập nhật hai khổ, lưu chỉnh vị trí story độc lập',()=>{
    const {doc}=fixture()
    try{doc.setMeta({takiFormats:{story:{t:{x:43,y:65}}}});doc.updateElement('t',{text:'Giá 240.000'})
      const s=doc.toSnapshot()
      for(const [key,w,h] of [['story',1080,1920],['ig-square',1080,1080]] as const){
        const next=campaignFormat(s,key,w,h,()=>undefined)
        expect(next.elements.t).toHaveProperty('text','Giá 240.000')
        if(key==='story')expect(next.elements.t).toMatchObject({x:43,y:65})
        else expect(next.elements.t.x).toBe(s.elements.t.x)
      }
    }finally{doc.destroy()}
  })
  it('ghép 300 dòng chính xác, giữ số 0 đầu của SKU, bảo toàn tiền và tên',()=>{
    const headers=['Họ và tên','Mã hàng','Giá bán','Link']
    const fields:Field[]=[{key:'recipient_name',label:'Người nhận',optional:false},{key:'sku',label:'SKU',optional:false},{key:'price',label:'Giá',optional:false},{key:'qr',label:'QR',kind:'qr',optional:false}]
    const pairs=columnHints(fields,headers,{})
    expect(Object.values(pairs)).toEqual(headers)
    expect(safeHints({price:'Không tồn tại',sku:'Giá bán'},fields,headers,{sku:{column:':Mã hàng',value:''}})).toEqual({})
    const rows=Array.from({length:300},(_,i)=>['Nguyễn Ánh '+i,String(i).padStart(6,'0'),(1000+i)+'.000','https://taki.vn/'+i])
    const choices=Object.fromEntries(Object.entries(pairs).map(([k,h])=>[k,{column:':'+h,value:''}]))
    const result=mapRows({headers,rows,lines:rows.map((_,i)=>i+2)},fields,choices,false)
    expect(result.problems).toHaveLength(0)
    expect(result.values.map(v=>fields.map(f=>v[f.key]))).toEqual(rows)
  })
})
