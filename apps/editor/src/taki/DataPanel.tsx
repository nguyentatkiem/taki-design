import {useState} from 'react'
import {useEditor} from '../editor/Editor'
import {useDoc,useUI} from '../editor/hooks'
import {makeChart,makeTable} from '../doc/factory'
import {tableChartData} from '../doc/chart-data'
import type {ChartKind} from '../doc/types'
import ChartPanel from '../panels/ChartPanel'
import TablePanel from '../panels/TablePanel'

const kinds:{value:ChartKind;name:string}[]=[{value:'column',name:'Cột'},{value:'bar',name:'Thanh ngang'},{value:'line',name:'Đường'},{value:'area',name:'Miền'},{value:'pie',name:'Tròn'},{value:'donut',name:'Vành khuyên'}]
export function DataPanel(){
  const ed=useEditor(),selection=useUI(s=>s.selection),page=useUI(s=>s.activePageId)
  const snap=useDoc(s=>s),current=selection.length===1?snap.elements[selection[0]]:undefined
  const [kind,setKind]=useState<ChartKind>('column')
  const data=current?.type==='table'?tableChartData(current.cells):null
  const source=current?.type==='chart'&&current.sourceTableId?snap.elements[current.sourceTableId]:undefined
  const choose=(id:string)=>ed.select([id],{expandGroups:false})
  function addChart(linked:boolean){
    const defaults={labels:['Tháng 1','Tháng 2','Tháng 3'],series:[{name:'Doanh thu',color:'#214ee8',values:[120,160,210]}]}
    const chart=makeChart(kind,{...(linked&&data?data:defaults),name:'Biểu đồ',...(linked&&current?{sourceTableId:current.id}:{})})
    ed.add([ed.fitToPage(chart,.64)])
    ed.ui.set({panel:'chart'})
  }
  return <><div className="tk-form"><button onClick={()=>{
    ed.add([ed.fitToPage(makeTable(4,2,{name:'Bảng số liệu',cells:[['Tháng','Doanh thu'],['Tháng 1','120'],['Tháng 2','160'],['Tháng 3','210']]}),.6)])
    ed.ui.set({panel:'chart'})
  }}>Thêm bảng số liệu</button>
  <label>Loại biểu đồ<select value={kind} onChange={e=>setKind(e.target.value as ChartKind)}>{kinds.map(k=><option key={k.value} value={k.value}>{k.name}</option>)}</select></label>
  <button onClick={()=>addChart(false)}>Thêm biểu đồ độc lập</button>
  {page&&(snap.pages[page]?.elementIds??[]).filter(id=>['table','chart'].includes(snap.elements[id].type)).map(id=>
    <button key={id} aria-pressed={current?.id===id} onClick={()=>choose(id)}>{snap.elements[id].name||'Lớp dữ liệu'} · {(snap.pages[page].elementIds.indexOf(id)+1)}</button>)}</div>
  {current?.locked?<p>Lớp đang khóa.</p>:current?.type==='table'?<>
    <button className="tk-primary" disabled={!data} onClick={()=>addChart(true)}>Tạo biểu đồ từ bảng</button>
    {!data&&<p>Cột đầu là nhãn. Các cột sau cần chứa số để tạo hoặc cập nhật biểu đồ.</p>}<TablePanel/></>:current?.type==='chart'?<>
    {source?.type==='table'?<div className="tk-form"><p>Biểu đồ cập nhật khi số liệu trong bảng nguồn thay đổi.</p>
      <button onClick={()=>choose(source.id)}>Sửa bảng nguồn</button><button onClick={()=>ed.update(current.id,{sourceTableId:undefined})}>Tách khỏi bảng</button></div>:<ChartPanel/>}
  </>:null}</>
}
