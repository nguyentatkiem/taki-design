export type Role='owner'|'editor'|'viewer'
export type Member={id:string;name:string;role:Role;username?:string}
export type Room={id:string;title:string;rev:number;submitted:number;approved:number;access:Role;settingsRev:number;policyRev:number;approvedPolicy:number;pinned?:boolean}
export type Workspace={me:Member;rooms:Room[];members:Member[]}
export const roleName={owner:'Chủ nhóm',editor:'Biên tập viên',viewer:'Người xem'}
const key='taki:team-access'
export const setTeamToken=(token:string)=>sessionStorage.setItem(key,token)
export const clearTeamToken=()=>sessionStorage.removeItem(key)
export function acceptInvite(hash:string){
  const token=new URLSearchParams(hash.split('?')[1]).get('invite')
  if(token&&/^[a-f0-9]{64}$/.test(token)){sessionStorage.setItem(key,token);history.replaceState(null,'','#/team')}
}
export async function teamRequest(path='',init:RequestInit={}){
  const token=sessionStorage.getItem(key)
  if(!token&&path!=='/login')throw Error('Mở liên kết mời do chủ nhóm cung cấp. Chủ nhóm chạy npm run team và mở liên kết hiện trong Terminal.')
  const res=await fetch('/api/team'+path,{...init,cache:'no-store',headers:{...init.headers,...(token?{Authorization:'Bearer '+token}:{})}})
  if(!res.ok){
    const fallback=res.status===404?'Hãy mở TAKI DESIGN tại địa chỉ của máy chủ nhóm.':'Không kết nối được với nhóm.'
    throw Object.assign(Error(await res.json().then(x=>x.error).catch(()=>fallback)),{status:res.status})
  }
  if(res.headers.get('Content-Type')?.includes('text/html'))throw Error('Địa chỉ này đang chạy bản cá nhân. Mở liên kết của máy chủ nhóm.')
  return res
}
export async function teamJson<T>(path='',init:RequestInit={}):Promise<T>{return (await teamRequest(path,init)).json()}
export function review(room:Room,action:string){return teamJson<Room>('/rooms/'+room.id+'/'+action,{method:'POST',body:JSON.stringify({rev:room.rev,policyRev:room.policyRev})})}
