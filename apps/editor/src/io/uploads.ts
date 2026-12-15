import type { Asset } from '../doc/types';
import { db,workspaceWrite } from './db';

// The uploads library is shared by every design on this device, like Canva's
// Uploads tab. Placing an upload copies its bytes into the design so the file
// stays complete on its own.

const listeners = new Set<() => void>();

export function onUploadsChange(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export async function addUpload(asset: Asset,campaign="") {
  await db.set('uploads', asset.id, { ...asset, campaign:campaign.trim().slice(0,80), addedAt: Date.now() });
  listeners.forEach((l) => l());
}

export async function listUploads(): Promise<(Asset & { addedAt: number })[]> {
  const all = await db.all<Asset & { addedAt: number }>('uploads');
  return all.map((r) => r.value).sort((a, b) => b.addedAt - a.addedAt);
}

export async function removeUpload(id: string) {
  await db.del('uploads', id);
  listeners.forEach((l) => l());
}

export async function setUploadCampaign(id:string,name:string){
  await workspaceWrite(['uploads'],tx=>new Promise<void>((resolve,reject)=>{
    const store=tx.objectStore('uploads'),request=store.get(id)
    request.onerror=()=>reject(request.error)
    request.onsuccess=()=>{if(!request.result){reject(Error('Ảnh đã được gỡ khỏi kho.'));return}
      store.put({...request.result,campaign:name.trim().slice(0,80)},id);resolve()}
  }))
  listeners.forEach(l=>l())
}
type StoredUpload=Asset & {addedAt:number;campaign?:string}
export type UploadInfo=Pick<StoredUpload,'id'|'name'|'width'|'height'|'addedAt'|'campaign'>
export async function uploadIndex() {
  const rows=await db.all<StoredUpload,UploadInfo>('uploads',undefined,({id,name,width,height,addedAt,campaign})=>({id,name,width,height,addedAt,campaign}))
  return rows.map(row=>row.value).sort((a,b)=>b.addedAt-a.addedAt)
}

export const getUpload=(id:string)=>db.get<Asset>('uploads',id)
