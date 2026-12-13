export type StatEvent = 'design_created'|'template_opened'|'export'|'generate_used'|'chatgpt_used'|'photo_placed'|'mcp_opened'
export const sharingOn=()=>false
export function setSharing(_on:boolean){}
export function pingOncePerDay(){}
export function track(_event:StatEvent){}
export type SubscribeResult='ok'|'invalid'|'limited'|'failed'
export async function subscribe(_email:string,_source:'footer'|'export'):Promise<SubscribeResult>{return 'failed'}
export const isSubscribed=()=>false
export const exportNoteSeen=()=>true
export function markExportNoteSeen(){}
export type Usage={installs30d:number,designs:number,exports:number}
export const useUsage=():Usage|null=>null
export const SHOW_USAGE_FROM=1000
