import {useEffect,useState} from 'react'
import {Editor,EditorContext} from '../../editor/Editor'
import {Layout} from '../../editor/EditorScreen'
import EditDialog from '../assistant/EditDialog'
import {DesignPreview} from '../DesignPreview'
import {download} from '../download'
import {preloadFonts} from '../../fonts/fonts'
import {openTeam} from './session'
import {RoomReview} from './RoomReview'
import {review,roleName,type Room} from './api'
import {writeTavlaFile} from '../../export/tavlaFile'
type Session=Awaited<ReturnType<typeof openTeam>>

export function TeamEditor({id}:{id:string}){
  const [session,setSession]=useState<Session>(),[editor,setEditor]=useState<Editor>()
  const [room,setRoom]=useState<Room>(),[status,setStatus]=useState('Đang kết nối…'),[blocked,block]=useState(false),[error,tell]=useState('')
  const [pageIndex,choose]=useState(0),[acting,wait]=useState(false)
  const [assistant,setAssistant]=useState(false)
  const [reviewOpen,inspect]=useState(false)
  useEffect(()=>{let live=true,session:Session|undefined
    openTeam(id,s=>{if(live){setRoom(s.room);setStatus(s.status);block(s.revoked)}}).then(s=>{
      if(!live){s.close();return}session=s
      const e=new Editor(s.doc,()=>s.me.name);setEditor(e);setSession(s)
      void preloadFonts(Object.values(s.doc.snapshot.elements).flatMap(n=>n.type==='text'?[n.fontFamily]:[])).catch(()=>{})
    }).catch(e=>{if(live)tell(e.message)})
    return()=>{live=false;session?.close()}
  },[id])
  async function act(action:string){
    if(!session||!room)return
    wait(true);tell('')
    try{await session.flush();await review(action==='submit'?session.currentRoom():room,action);await session.cycle()}catch(e){tell((e as Error).message)}finally{wait(false)}
  }
  async function rescue(){
    if(!session)return
    try{await download(await writeTavlaFile(session.doc),'Ban-nhap-nhom.takidesign')}catch(e){tell((e as Error).message)}
  }
  function leave(){
    if(session?.hasUnsaved()&&!window.confirm('Rời nhóm và bỏ các thay đổi chưa đồng bộ?'))return
    session?.discardOnExit();location.hash='/team'
  }
  if(!session||!editor||!room||blocked)return <main className="tk-hub"><a href="#/team">← Kho nhóm</a><p role="status">{error||status}</p>{blocked&&session?.hasUnsaved()&&<button onClick={leave}>Rời nhóm</button>}{blocked&&session?.hasUnsaved()&&<button onClick={rescue}>Tải bản nháp về máy</button>}</main>
  const header=<header className="topbar tk-editor-header team-head"><a href="#/team">← Kho nhóm</a><strong>{room.title}</strong><small>{roleName[room.access]}</small><span role="status">{status}</span>
    {room.access!=='viewer'&&<button onClick={()=>setAssistant(true)}>Trợ lý AI</button>}
    <button onClick={()=>inspect(true)}>Kiểm tra nhận diện</button>{reviewOpen&&<RoomReview id={id} onClose={()=>inspect(false)}/>}
    {error&&<span role="alert">{error}</span>}{status.startsWith('Chưa lưu ·')&&<button onClick={leave}>Rời nhóm</button>}
    {room.access!=='viewer'&&<><button onClick={rescue}>Tải bản nháp</button>{room.submitted!==room.rev&&(room.approved!==room.rev||room.approvedPolicy!==room.policyRev)&&<button disabled={acting} onClick={()=>act('submit')}>Gửi duyệt</button>}</>}
    {room.submitted===room.rev&&(session.me.role==='owner'?<button disabled={acting} onClick={()=>act('approve')}>Duyệt bản {room.rev}</button>:<span>Chờ chủ nhóm duyệt</span>)}</header>
  if(room.access==='viewer'){
    const snap=session.doc.snapshot,page=snap.pageOrder[Math.min(pageIndex,snap.pageOrder.length-1)]
    return <><div className="team-read-head">{header}</div><main className="tk-hub"><h1>{room.title}</h1><label>Trang <select aria-label="Trang xem" value={page} onChange={e=>choose(snap.pageOrder.indexOf(e.target.value))}>{snap.pageOrder.map((p,i)=><option key={p} value={p}>{i+1} · {snap.pages[p].name}</option>)}</select></label><div className="team-preview"><DesignPreview doc={session.doc} page={page} revision={room.rev} label={room.title}/></div><h2>Bình luận trên trang</h2>{Object.values(snap.comments).filter(c=>c.pageId===page).map(c=><article key={c.id}><strong>{c.author}</strong> {c.text}{c.replies.map((r,i)=><p key={i}>{r.author} · {r.text}</p>)}</article>)}</main></>
  }
  return <EditorContext.Provider value={editor}><Layout header={header}/>{assistant&&<EditDialog close={()=>setAssistant(false)}/>}</EditorContext.Provider>
}
