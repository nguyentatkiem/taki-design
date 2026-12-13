import { DesignDoc, newId } from '../doc/design'
import type { DesignSnapshot } from '../doc/types'
import { db, workspaceWrite } from '../io/db'
import { importDesign } from '../io/designs'
import { thumbnail } from '../export/render'
import { writeTavlaFile } from '../export/tavlaFile'
import { findFields } from './batch/prepare'

export interface PersonalTemplate {
  id: string
  name: string
  pages: number
  created: number
  cover?: Blob
  fields: { key: string; label: string }[]
}

const prefix = 'taki:template:'
const fileKey = (id: string) => 'taki:template-file:' + id
export const fieldKey = (name: string) => name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

export async function savePersonalTemplate(source: DesignDoc, name: string, assignments: Record<string, string>) {
  const snapshot = structuredClone(source.toSnapshot())
  snapshot.meta.title = name.trim()
  if (!snapshot.meta.title) throw Error('Hãy đặt tên cho mẫu.')
  const labels = { ...snapshot.meta.takiFieldLabels }
  for (const [id, name] of Object.entries(assignments)) {
    const label = name.trim()
    if (!label) continue
    const key = fieldKey(label)
    if (!/^[a-z][a-z0-9_]{0,30}$/.test(key) || ['constructor', 'prototype'].includes(key))
      throw Error('Tên trường cần bắt đầu bằng chữ và dài tối đa 31 ký tự sau khi chuyển thành mã.')
    if (Object.hasOwn(labels, key) && labels[key] !== label) throw Error('Hai tên trường trùng mã ' + key + '. Hãy dùng cùng một tên hoặc đổi tên.')
    const layer = snapshot.elements[id]
    if (layer?.type !== 'text' || layer.locked || layer.hidden) throw Error('Lớp chữ đã thay đổi. Hãy mở lại cửa sổ lưu mẫu.')
    layer.takiPattern = '{{' + key + '}}'
    labels[key] = label
  }
  snapshot.meta.takiFieldLabels = labels
  const copy = new DesignDoc()
  try {
    copy.load(snapshot, [...source.assets.values()])
    const archive = await writeTavlaFile(copy)
    if (archive.size > 200 * 1024 * 1024) throw Error('Mẫu vượt quá 200 MiB. Hãy giảm dung lượng ảnh hoặc video.')
    const cover = await thumbnail(copy, snapshot, snapshot.pageOrder[0]).catch(() => undefined)
    const record: PersonalTemplate = { id: newId(), name: snapshot.meta.title, created: Date.now(), cover,
      pages: snapshot.pageOrder.length, fields: findFields(snapshot, snapshot.pageOrder).required.map(({key, label}) => ({key, label})) }
    await workspaceWrite(['settings'], async tx => {
      const store = tx.objectStore('settings')
      store.add(archive, fileKey(record.id))
      store.add(record, prefix + record.id)
    })
    return record
  } finally { copy.destroy() }
}

export async function listPersonalTemplates() {
  const entries = await db.all<PersonalTemplate>('settings', IDBKeyRange.bound(prefix, prefix + '\uffff'))
  return entries.map(e => e.value).sort((a,b) => b.created - a.created)
}

export async function templateArchive(id: string) {
  const file = await db.get<Blob>('settings', fileKey(id))
  if (!file) throw Error('Mẫu này đã được xóa khỏi thiết bị.')
  return file
}

export function removeTemplate(id: string) {
  return workspaceWrite(['settings'], async tx => {
    const store = tx.objectStore('settings')
    store.delete(fileKey(id))
    store.delete(prefix + id)
  })
}

export async function instantiateTemplate(record: PersonalTemplate, values: Record<string, string>) {
  const archive = await templateArchive(record.id)
  const id = await importDesign(archive, (snapshot: DesignSnapshot) => {
    snapshot.meta.title = record.name + ' · Bản sao'
    const { bindings } = findFields(snapshot, snapshot.pageOrder)
    for (const [id, { keys, pattern }] of bindings) {
      const el = snapshot.elements[id]
      if (el.type !== 'text' || !pattern || !keys.some(key => values[key]?.trim())) continue
      if (!keys.every(key => values[key]?.trim())) throw Error('Hãy điền đủ các trường dùng chung trong lớp chữ “' + el.text.slice(0, 35) + '”.')
      el.text = pattern.replace(/\{\{\s*([a-z][a-z0-9_]{0,30})\s*\}\}/gi, (_, key: string) => values[key.toLowerCase()].trim())
      delete el.runs
    }
  })
  if (!id) throw Error('Không đọc được dữ liệu mẫu.')
  return id
}
