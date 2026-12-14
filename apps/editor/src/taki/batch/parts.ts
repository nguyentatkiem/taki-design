import {download} from '../download'

export class BatchSizeError extends Error {}

type PartOptions = {
  offset: number
  count: number
  limit: number
  all: boolean
  signal: AbortSignal
  exportPart: (first: number, end: number) => Promise<boolean>
  onSaved: (end: number, limit: number) => void
}

// End is exclusive. Advance only when the destination has accepted a complete file.
export async function exportParts({offset,count,limit,all,signal,exportPart,onSaved}: PartOptions) {
  if (!Number.isSafeInteger(limit) || limit < 1) throw Error('Số bản mỗi tệp phải là số nguyên dương.')
  while (offset < count) {
    signal.throwIfAborted()
    const end = Math.min(offset + limit, count)
    try {
      if (!await exportPart(offset,end)) return false
    } catch (error) {
      if (!(error instanceof BatchSizeError) || end-offset === 1) throw error
      limit = Math.ceil((end-offset)/2)
      continue
    }
    offset = end
    onSaved(end,limit)
    if (!all) break
  }
  return true
}

type DirectoryWindow = Window & {
  showDirectoryPicker?: (options:{mode:'readwrite'}) => Promise<FileSystemDirectoryHandle>
}

export function canSaveFolder() {
  return typeof (window as DirectoryWindow).showDirectoryPicker === 'function' && !window.tavlaDesktop
}

export async function newBatchFolder() {
  const parent = await (window as DirectoryWindow).showDirectoryPicker!({mode:'readwrite'})
  const name = 'TAKI-' + new Date().toISOString().slice(0,10) + '-' + crypto.randomUUID()
  return parent.getDirectoryHandle(name,{create:true})
}

export async function savePart(folder:FileSystemDirectoryHandle|null,blob:Blob,name:string,signal:AbortSignal) {
  signal.throwIfAborted()
  if (!folder) return download(blob,name)
  try {
    await folder.getFileHandle(name)
    throw Error('Đã có tệp '+name+' trong thư mục xuất. Hãy di chuyển tệp đó hoặc tải riêng phần này.')
  } catch (e) {
    if (!(e instanceof DOMException && e.name==='NotFoundError')) throw e
  }
  const handle = await folder.getFileHandle(name,{create:true})
  let stream:FileSystemWritableFileStream|undefined
  try {
    signal.throwIfAborted()
    stream=await handle.createWritable()
    await stream.write(blob)
    signal.throwIfAborted()
    await stream.close()
    return true
  } catch (error) {
    await stream?.abort().catch(()=>{})
    // A cancelled write can leave the empty file created above.
    try {
      const current=await folder.getFileHandle(name)
      if (await current.isSameEntry(handle) && (await current.getFile()).size===0) await folder.removeEntry(name)
    } catch { /* Keep the original write error. */ }
    throw error
  }
}
