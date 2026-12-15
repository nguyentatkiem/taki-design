import {fail} from './accounts.mjs'

const defaults = {visibility:'team', grants:{}, colors:[], fonts:[]}
export const settingsOf = room => room.settings || defaults
export function access(room, member) {
  if (member.role === 'owner') return 'owner'
  const settings = settingsOf(room)
  if (settings.visibility === 'team') return member.role
  const grant = settings.grants[member.id]
  if (grant) return member.role === 'viewer' ? 'viewer' : grant
}
export function describe(room, member) {
  const {id,title,rev,submitted,approved} = room
  return {id,title,rev,submitted,approved,pinned:!!room.pinned,access:access(room,member),settingsRev:room.settingsRev || 0,
    approvedPolicy:room.approvedPolicy || 0,policyRev:room.policyRev || 0}
}
export function record(room, member, action) {
  room.history ??= []
  room.history.push({action, actor:member.name, actorId:member.id, rev:room.rev,
    policyRev:room.policyRev || 0, at:new Date().toISOString(),
    ...(action==='policy'?{colors:settingsOf(room).colors, fonts:settingsOf(room).fonts}:{})})
}
function paletteColor(value) {
  if (typeof value !== 'string') return
  const match = /^#([a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.exec(value.trim())
  if (!match) return
  const hex = match[1].toLowerCase()
  return '#' + (hex.length <= 4 ? [...hex].map(c => c+c).join('') : hex)
}
function rules(values, normalize) {
  if (!Array.isArray(values) || values.length > 64) fail(400, 'Mỗi danh sách màu hoặc phông tối đa 64 mục.')
  return [...new Set(values.map(value => {
    const normalized = normalize(value)
    if (!normalized) fail(400, 'Kiểm tra lại mã màu HEX và tên phông trong bộ nhận diện.')
    return normalized
  }))].sort()
}
export function validateSettings(input, members) {
  const {visibility,grants,colors,fonts} = input
  if (!['team','restricted'].includes(visibility) || !grants || typeof grants !== 'object' || Array.isArray(grants)) fail(400, 'Thiết lập quyền không hợp lệ.')
  const clean = {}
  for (const [id,role] of Object.entries(grants)) {
    const member = members.find(m => m.id === id)
    if (!member || !['editor','viewer'].includes(role) || (role === 'editor' && member.role === 'viewer')) fail(400, 'Quyền thiết kế vượt quyền của thành viên hoặc thành viên đã bị xóa.')
    clean[id] = role
  }
  return {visibility, grants:clean, colors:rules(colors, v => {
    const c = paletteColor(v)
    return c?.length === 7 ? c : undefined
  }), fonts:rules(fonts, v => typeof v === 'string' && v.trim().length <= 100 && v.trim().toLowerCase())}
}

function visibleColor(value) {
  const hex = paletteColor(value)
  if (hex) return hex.length === 9 && hex.endsWith('00') ? null : hex.slice(0,7)
  const css = String(value).trim().toLowerCase()
  if (css === 'transparent' || css === 'none') return null
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/.exec(css)
  if (rgb && rgb.slice(1,4).every(n => Number(n) <= 255)) {
    if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null
    return '#' + rgb.slice(1,4).map(n => Number(n).toString(16).padStart(2,'0')).join('')
  }
  return css
}
export function inspectBrand(doc, {colors, fonts}) {
  const issues = [], palette = new Set(colors), families = new Set(fonts)
  let total = 0
  if (!colors.length && !fonts.length) return {issues,total}
  const pages = doc.getMap('pages').toJSON(), elements = doc.getMap('elements').toJSON()
  for (const [i, id] of doc.getArray('pageOrder').toArray().entries()) {
    const page = pages[id]
    if (!page || page.hidden) continue
    let layer = 'Nền trang'
    function check(kind, value) {
      if (!value || typeof value !== 'string') return
      const normalized = kind === 'Màu' ? visibleColor(value) : value.trim().toLowerCase()
      const allowed = kind === 'Màu' ? palette : families
      if (allowed.size && normalized && !allowed.has(normalized)) {
        total++
        if (issues.length < 50) issues.push({page:i+1,layer,kind,value:value.slice(0,100)})
      }
    }
    const color = v => check('Màu',v)
    function fill(f) {
      if (!f) return
      color(f.color)
      color(f.background)
      for (const stop of f.stops || []) color(stop.color)
    }
    fill(page.background)
    for (const elemId of page.elementIds || []) {
      const e = elements[elemId]
      if (!e || e.hidden || e.opacity === 0) continue
      layer = String(e.name || e.text || elemId).slice(0,72)
      check('Phông',e.fontFamily)
      if (e.gradient) fill(e.gradient)
      else color(e.color)
      fill(e.fill)
      if (e.stroke?.width) color(e.stroke.color)
      if (e.border?.width) color(e.border.color)
      color(e.shadow?.color)
      if (e.effect && e.effect.kind !== 'none') color(e.effect.color)
      for (const item of [...(e.runs || []), ...(e.series || []), ...(e.paths || [])]) color(item.color)
      for (const key of ['background','textColor','headerFill','headerColor','bodyFill','stripeFill','lineColor']) color(e[key])
      if (e.showGrid) color(e.gridColor)
      for (const value of Object.values(e.colors || {})) color(value)
    }
  }
  return {issues,total}
}
