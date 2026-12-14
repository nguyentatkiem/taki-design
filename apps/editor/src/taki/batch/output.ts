import type { DesignDoc } from '../../doc/design'
import type { DesignSnapshot } from '../../doc/types'
import { renderPageBlob,type AssetReader } from '../../export/render'
import { download } from '../download'
import {serial,type Table,type RowProblem} from './data'
import {BatchSizeError} from './parts'

export type BatchFormat = 'zip' | 'pdf'
export function fileStem(snapshot: DesignSnapshot, count=snapshot.pageOrder.length) {
  const { takiTemplate, takiBatch } = snapshot.meta
  const slug = typeof takiTemplate === 'string' && /^(ot|cv|vn|hycanvas):[a-z0-9_-]+$/i.test(takiTemplate)
    ? takiTemplate.replace(':', '-') : 'taki-design'
  const perRow = takiBatch?.pagesPerRow ?? 1
  const start = takiBatch?.start ?? 1
  const last = start + Math.ceil(count / perRow) - 1
  return slug + '-' + serial(start) + '-' + serial(last)
}

export function pageFilename(index: number, first: number, perRow: number) {
  const number = serial(first + Math.floor(index / perRow))
  const page = perRow > 1 ? '-p' + String(index % perRow + 1).padStart(2, '0') : ''
  return number + page + '.png'
}

export async function exportBatch(doc: DesignDoc, snapshot: DesignSnapshot, format: BatchFormat,
  signal: AbortSignal, report: (done: number) => void) {
  return exportRows(snapshot, snapshot.pageOrder.length, [{doc,snapshot}], format, signal, report)
}

export function checkFileNames(table:Table, pattern:string) {
  const problems:RowProblem[] = []
  if (!pattern.trim()) return {names:undefined,problems}
  const columns = new Map(table.headers.map((header,i)=>[header,i]))
  for (const token of pattern.matchAll(/\{([^{}]+)\}/g)) {
    if (!columns.has(token[1].trim())) throw Error('Tên tệp dùng cột chưa có: '+token[1])
  }
  const seen = new Map<string,number>()
  const flagged = new Set<number>()
  const names = table.rows.map((cells,row)=>{
    let reason = ''
    const value = pattern.replace(/\{([^{}]+)\}/g,(_,key:string)=>{
      const cell = cells[columns.get(key.trim())!].trim()
      if (!cell) reason='Thiếu '+key+' để đặt tên tệp.'
      return cell
    }).normalize('NFC').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').trim().replace(/[. ]+$/,'')
    if (!reason && (!value || value.length>160 || /^[.]/.test(value) || /[{}]/.test(value) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(value))) reason='Tên tệp không hợp lệ ở dòng '+table.lines[row]+'.'
    if (!reason) {
      const key=value.toLowerCase(), first=seen.get(key)
      if (first===undefined) seen.set(key,row)
      else {
        reason='Trùng tên tệp ở dòng '+table.lines[first]+' và dòng '+table.lines[row]+': '+value
        if (!flagged.has(first)) {
          problems.push({row:first,field:'Tên tệp PNG',reason})
          flagged.add(first)
        }
      }
    }
    if (reason) problems.push({row,field:'Tên tệp PNG',reason})
    return value
  })
  return {names,problems}
}

export function fileNames(table:Table,pattern:string) {
  const {names,problems}=checkFileNames(table,pattern)
  if (problems.length) throw Error(problems[0].reason)
  return names
}

export function problemReport(table:Table,problems:RowProblem[]) {
  const cell=(value:string)=>{
    const safe=/^[\s]*[=+@-]/.test(value) ? "'"+value : value
    return '"'+safe.replaceAll('"','""')+'"'
  }
  const rows=problems.map(p=>[String(table.lines[p.row]),p.field,p.reason])
  return '\uFEFF'+[['Dòng nguồn','Trường','Lỗi'],...rows].map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
}

type SourceRow={doc:AssetReader;snapshot:DesignSnapshot}
export async function exportRows(snapshot:DesignSnapshot, total:number, rows:Iterable<SourceRow>|AsyncIterable<SourceRow>,
  format:BatchFormat, signal:AbortSignal, report:(done:number)=>void,names?:string[],save=download){
  const { width, height, takiBatch } = snapshot.meta
  if (width * height > 45_000_000 || Math.max(width, height) > 14000)
    throw Error('Kích thước trang quá lớn để xuất hàng loạt.')
  const start = takiBatch?.start ?? 1
  const perRow = takiBatch?.pagesPerRow ?? 1
  if (!Number.isSafeInteger(start) || start < 1 || !Number.isSafeInteger(perRow) || perRow < 1)
    throw Error('Dữ liệu đánh số trang không hợp lệ.')
  const stem = fileStem(snapshot,total)
  const orientation = width > height ? 'landscape' : 'portrait'
  const size: [number, number] = [width * .75, height * .75]
  const pdf = format === 'pdf' ? new (await import('jspdf')).jsPDF({ orientation, unit: 'pt', format: size, compress: true }) : null
  const zip = format === 'zip' ? new (await import('jszip')).default() : null
  let bytes = 0
  const scale = pdf ? Math.min(1.5, Math.sqrt(45_000_000 / (width * height)), 14000 / Math.max(width, height)) : 1
  let i=0
  for await(const row of rows) for (const pageId of row.snapshot.pageOrder) {
    signal.throwIfAborted()
    const image = await renderPageBlob(row.doc, row.snapshot, pageId, { type: pdf ? 'jpg' : 'png', scale, quality: .94 })
    signal.throwIfAborted()
    bytes += image.size
    if (bytes > 190 * 1024 * 1024) throw new BatchSizeError('Tệp vượt 190 MiB. Hãy giảm số bản mỗi tệp hoặc kích thước trang.')
    if (pdf) {
      if (i) pdf.addPage(size, orientation)
      pdf.addImage(new Uint8Array(await image.arrayBuffer()), 'JPEG', 0, 0, size[0], size[1], 'trang-' + i, 'FAST')
    }
    if (zip) {
      const name=names?.[Math.floor(i/perRow)]
      const filename=name?name+(perRow>1?'-p'+String(i%perRow+1).padStart(2,'0'):'')+'.png':pageFilename(i,start,perRow)
      zip.file(filename,image)
    }
    report(++i)
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  signal.throwIfAborted()
  const blob = pdf ? pdf.output('blob') : await zip!.generateAsync({ type: 'blob', compression: 'STORE' })
  signal.throwIfAborted()
  if(blob.size>190*1024*1024)throw new BatchSizeError('Tệp vượt 190 MiB. Hãy giảm số bản mỗi tệp hoặc kích thước trang.')
  return save(blob, stem + '.' + format)
}
