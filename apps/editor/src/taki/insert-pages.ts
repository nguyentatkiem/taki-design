import type {Editor} from '../editor/Editor'
import type {Asset, DesignSnapshot} from '../doc/types'
import {cloneElements} from '../doc/design'
import {resizeSnapshot} from '../canvas/resize'

// Follow OpenTempl's empty-page/insert-after behavior with fresh layer and group IDs.
export function insertPages(editor:Editor, snapshot:DesignSnapshot, assets:Asset[], active:string, page?:number) {
  const doc = editor.doc
  const destination = editor.s.pages[active]
  if (!destination) throw Error('Trang đích đã đóng.')
  const {width,height} = editor.s.meta
  const sized = snapshot.meta.width === width && snapshot.meta.height === height ? snapshot :
    resizeSnapshot(snapshot,width,height,id=>assets.find(asset=>asset.id===id))
  const ids = page === undefined ? sized.pageOrder : [sized.pageOrder[page]]
  if (!ids.length || ids.some(id=>!sized.pages[id])) throw Error('Trang mẫu không hợp lệ.')
  const empty = destination.elementIds.length === 0 && !destination.audioTracks?.length && !destination.captions?.length && !destination.notes && !destination.name && destination.transition==='none' && destination.duration===5 && !destination.hidden &&
    destination.background.type === 'solid' && destination.background.color.toLowerCase() === '#ffffff'
  if (editor.s.pageOrder.length + ids.length - Number(empty) > 250 ||
      Object.keys(editor.s.elements).length + ids.reduce((n,id)=>n+sized.pages[id].elementIds.length,0)>100000)
    throw Error('Dự án vượt giới hạn 250 trang hoặc 100.000 lớp.')
  let index = editor.s.pageOrder.indexOf(active) + 1
  let first = active
  doc.undo.stopCapturing()
  doc.transact(()=>{
    if(sized.meta.takiFieldLabels) doc.setMeta({takiFieldLabels:{...editor.s.meta.takiFieldLabels,...sized.meta.takiFieldLabels}})
    for (const asset of assets) if (!doc.getAsset(asset.id)) doc.addAsset(asset)
    ids.forEach((id,i)=>{
      const {id:source,elementIds,...pageData} = sized.pages[id]
      const target = !i && empty ? active : doc.addPage(pageData,index++)
      if (target===active) doc.updatePage(active,pageData)
      if (!i) first=target
      for (const layer of cloneElements(elementIds.map(key=>sized.elements[key]))) doc.addElement(target,layer)
    })
  })
  doc.undo.stopCapturing()
  editor.setActivePage(first)
  editor.select([])
  return ids.length
}
