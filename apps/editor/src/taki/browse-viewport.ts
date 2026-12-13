type ViewportState = {top:number}
const key = 'taki:catalog-viewports'
let rows: [string,ViewportState][] = []
try {
  const stored:unknown = JSON.parse(sessionStorage.getItem(key) || '[]')
  if(Array.isArray(stored)) rows = stored.filter(row => Array.isArray(row) && typeof row[0]==='string' &&
    Number.isFinite(row[1]?.top) && row[1].top>=0).slice(-40)
} catch {}
const views = new Map(rows)
export function viewOf(route:string) { return views.get(route) ?? {top:0} }
export function rememberView(route:string,position:ViewportState){
  views.delete(route);views.set(route,position)
  if(views.size>40) views.delete(views.keys().next().value!)
  try{sessionStorage.setItem(key,JSON.stringify([...views]))}catch{}
}

