// Build three editable scenes from the AI Sales design shipped with the Mac app.
import fs from 'node:fs'
import * as Y from 'yjs'

const bytes = fs.readFileSync('scripts/localhost-mac/AI_Sales_2027.takidesign')
const doc = new Y.Doc()
Y.applyUpdate(doc, bytes.subarray(7))
const order = doc.getArray('pageOrder')
const pages = doc.getMap('pages')
const elements = doc.getMap('elements')
const first = pages.get(order.get(0))
const originals = first.get('elementIds').toArray().map(id => elements.get(id).toJSON())
doc.getMap('meta').set('title', 'AI cho đội Sales · Ba cảnh')
first.set('duration', 2)
first.set('name', 'Mở lớp')
const scenes = [
  { name: 'Thực hành', color: '#0D423D', accent: '#8CF1C2', title: 'Hỏi đúng nhu cầu', sub: 'Dùng AI soạn ba câu hỏi trước cuộc gọi', tag: 'BÀI THỰC HÀNH', action: 'Bắt đầu  ↗' },
  { name: 'Áp dụng', color: '#421D40', accent: '#FFBEA8', title: 'Chốt lịch hẹn', sub: 'Viết lời mời phù hợp với từng khách hàng', tag: 'ỨNG DỤNG AI', action: 'Thử ngay  ↗' }
]
for (const [i, scene] of scenes.entries()) {
  const id = 'scene-' + (i + 2)
  const page = new Y.Map()
  const ids = new Y.Array()
  const copy = { ...first.toJSON(), id, name: scene.name, background: {type:'solid', color:scene.color}, elementIds:ids, transition:'fade', duration:2 }
  for (const [k,v] of Object.entries(copy)) page.set(k,v)
  pages.set(id,page)
  order.push([id])
  for (const original of originals) {
    const data = {...original, id:id+'-'+original.id}
    if (data.type === 'text') {
      const replacements = {'LỚP TRỰC TUYẾN':scene.tag,'AI cho đội Sales 2027':scene.title,'Từ cuộc gọi đầu tiên đến lịch hẹn':scene.sub,'Đăng ký ngay  ↗':scene.action}
      data.text = replacements[data.text] ?? data.text
      delete data.takiPattern
    }
    if (data.fill?.color === '#E4FF55') data.fill = {type:'solid',color:scene.accent}
    const el = new Y.Map()
    for (const [k,v] of Object.entries(data)) el.set(k,v)
    elements.set(data.id,el)
    ids.push([data.id])
  }
}
fs.writeFileSync(process.argv[2],Buffer.concat([bytes.subarray(0,7),Y.encodeStateAsUpdate(doc)]))
