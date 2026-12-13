type ViewportState = {size:number;top:number}
const key = 'taki:catalog-viewports'
let rows: [string,ViewportState][] = []
try {
  const stored:unknown = JSON.parse(sessionStorage.getItem(key) || '[]')
  if(Array.isArray(stored)) rows = stored.filter(row => Array.isArray(row) && typeof row[0]==='string' &&
    Number.isInteger(row[1]?.size) && row[1].size>=20 && Number.isFinite(row[1].top)).slice(-40)
} catch {}
const views = new Map(rows)
export function viewOf(route:string) { return views.get(route) ?? {size:20,top:0} }
export function rememberView(route:string,patch:Partial<ViewportState>){
  const next={...viewOf(route),...patch}
  views.delete(route);views.set(route,next)
  if(views.size>40) views.delete(views.keys().next().value!)
  try{sessionStorage.setItem(key,JSON.stringify([...views]))}catch{}
}

