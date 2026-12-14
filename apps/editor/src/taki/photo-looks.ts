import {NO_FILTERS} from '../doc/factory'
import type {ImageFilters} from '../doc/types'
import {db, workspaceWrite} from '../io/db'
import {FILTER_PRESETS} from '../render/paint'

export type PhotoLook = {name: string; filters: ImageFilters}
export const lookKey = (name: string) => name.trim().normalize('NFC').toLocaleLowerCase('vi')
const prefix = 'photo-look:'

export const builtInLooks: PhotoLook[] = Object.keys(FILTER_PRESETS).map(preset => ({
  name: preset === 'none' ? 'Gốc' : preset, filters: {...NO_FILTERS, preset}
}))

export function indexLooks(saved: PhotoLook[]) {
  return new Map([...builtInLooks, ...saved].map(look => [lookKey(look.name), look]))
}

export const builtInLookIndex = indexLooks([])

export async function listPhotoLooks() {
  const entries = await db.all<PhotoLook>('settings', IDBKeyRange.bound(prefix, prefix + '\uffff'))
  return entries.map(entry => entry.value).sort((a, b) => a.name.localeCompare(b.name, 'vi'))
}

export async function savePhotoLook(input: string, filters: ImageFilters) {
  const name = input.trim().normalize('NFC')
  if (!name || name.length > 64) throw Error('Đặt tên hiệu ứng từ 1 đến 64 ký tự.')
  const key = lookKey(name)
  if (builtInLooks.some(look => lookKey(look.name) === key)) throw Error('Tên này thuộc bộ lọc có sẵn. Hãy chọn tên khác.')
  const item = {name, filters: structuredClone(filters)}
  try {
    await workspaceWrite(['settings'], async tx => {
      tx.objectStore('settings').add(item, prefix + key)
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'ConstraintError') throw Error('Tên hiệu ứng đã có. Hãy chọn tên khác.')
    throw Error('Chưa lưu được hiệu ứng trên thiết bị.')
  }
  return item
}

export function deletePhotoLook(name: string) {
  return db.del('settings', prefix + lookKey(name))
}
