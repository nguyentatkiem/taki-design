import {useState} from 'react'
import {setTeamToken,teamJson} from './api'

export function Account({activate,owner=false,done}:{activate:boolean;owner?:boolean;done:()=>Promise<void>}){
  const [username,setUser]=useState(''),[password,setPass]=useState(''),[error,tell]=useState(''),[busy,wait]=useState(false)
  const [displayName,setName]=useState('')
  return <form className="team-account" onSubmit={async e=>{
    e.preventDefault();wait(true);tell('')
    try{
      const {token}=await teamJson<{token:string}>(activate?'/account':'/login',{method:'POST',body:JSON.stringify({username,password,displayName})})
      setTeamToken(token);setPass('');await done()
    }catch(e){tell((e as Error).message)}finally{wait(false)}
  }}>
    <h2>{activate?(owner?'Tạo tài khoản chủ nhóm':'Tạo tài khoản từ lời mời'):'Đăng nhập vào nhóm'}</h2>
    {activate&&!owner&&<p>Sau khi tạo tài khoản, dùng tên và mật khẩu để đăng nhập trên thiết bị khác. Liên kết mời sẽ hết hiệu lực.</p>}
    {activate&&owner&&<label>Tên người duyệt <input required maxLength={80} value={displayName} onChange={e=>setName(e.target.value)}/></label>}
    <div className="hub-filters"><label>Tên đăng nhập <input required autoComplete="username" maxLength={40} value={username} onChange={e=>setUser(e.target.value)}/></label>
    <label>Mật khẩu <input type="password" required minLength={activate?10:1} maxLength={128} autoComplete={activate?'new-password':'current-password'} value={password} onChange={e=>setPass(e.target.value)}/></label>
    <button disabled={busy}>{activate?'Kích hoạt tài khoản':'Đăng nhập'}</button></div>{error&&<p role="alert">{error}</p>}
  </form>
}
