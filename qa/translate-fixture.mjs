// Add a table, mixed text styles and a second page to an actual TAKI catalogue design.
import fs from 'node:fs'
import * as Y from 'yjs'

const [action,source,output]=process.argv.slice(2)
const bytes=fs.readFileSync(source), doc=new Y.Doc()
Y.applyUpdate(doc,bytes.subarray(7))
const elements=doc.getMap('elements'),pages=doc.getMap('pages'),order=doc.getArray('pageOrder')
if(action==='read'){
  console.log(JSON.stringify(elements.toJSON()))
}else{
  const page=pages.get(order.get(0)),ids=page.get('elementIds')
  const base=[...elements.values()].find(el=>el.get('type')==='text').toJSON()
  function element(props,target=ids){
    const map=new Y.Map()
    for(const [k,v] of Object.entries(props))map.set(k,v)
    elements.set(props.id,map);target.push([props.id])
  }
  const second=new Y.Map()
  second.set('id','second');second.set('name','Trang thử');second.set('background',page.get('background'));second.set('elementIds',new Y.Array())
  pages.set('second',second);order.push(['second'])
  element({...base,id:'dynamic',text:'Khai giảng  21/12/2026',takiPattern:'Khai giảng  {{date}}',w:320,h:90,fontSize:22})
  element({...base,id:'rich',text:'Giữ chỗ học',takiPattern:'{{q_title}}',runs:[{start:0,end:11,fontWeight:700,color:'#1144ff'}]})
  element({...base,id:'locked',text:'Đặt bàn',locked:true})
  element({...base,id:'p2',text:'Ngày hội AI',takiPattern:'{{q_title}}'},second.get('elementIds'))
  element({id:'table',type:'table',x:12,y:24,w:684,h:160,rotation:0,opacity:1,cols:2,rows:2,
    cells:[['Sản phẩm mới','Kế hoạch quý'],['Mẻ rang mới','-12.50']],fontFamily:'Inter',fontSize:18,textColor:'#102040',headerFill:'#092255',headerColor:'#ffffff',bodyFill:'#ffffff',lineColor:'#dddddd',radius:0})
  element({id:'custom',...Object.fromEntries(Object.entries(base).filter(([k])=>!['id','takiPattern'].includes(k))),text:'Dòng mới ZZX {{code}}',w:100,h:45,fontSize:20})
  fs.writeFileSync(output,Buffer.concat([bytes.subarray(0,7),Y.encodeStateAsUpdate(doc)]))
}
