import type { DesignDoc } from '../../doc/design'
import type { DesignSnapshot } from '../../doc/types'
import { renderPageBlob } from '../../export/render'
import { download } from '../download'
import { serial } from './data'

export type BatchFormat = 'zip' | 'pdf'
export function fileStem(snapshot: DesignSnapshot) {
  const { takiTemplate, takiBatch } = snapshot.meta
  const slug = typeof takiTemplate === 'string' && /^(ot|cv|vn):[a-z0-9_-]+$/i.test(takiTemplate)
    ? takiTemplate.replace(':', '-') : 'taki-design'
  const perRow = takiBatch?.pagesPerRow ?? 1
  const start = takiBatch?.start ?? 1
  const last = start + Math.ceil(snapshot.pageOrder.length / perRow) - 1
  return slug + '-' + serial(start) + '-' + serial(last)
}

export function pageFilename(index: number, first: number, perRow: number) {
  const number = serial(first + Math.floor(index / perRow))
  const page = perRow > 1 ? '-p' + String(index % perRow + 1).padStart(2, '0') : ''
  return number + page + '.png'
}

export async function exportBatch(doc: DesignDoc, snapshot: DesignSnapshot, format: BatchFormat,
  signal: AbortSignal, report: (done: number) => void) {
  const { width, height, takiBatch } = snapshot.meta
  if (width * height > 45_000_000 || Math.max(width, height) > 14000)
    throw Error('Kích thước trang quá lớn để xuất hàng loạt.')
  const start = takiBatch?.start ?? 1
  const perRow = takiBatch?.pagesPerRow ?? 1
  if (!Number.isSafeInteger(start) || start < 1 || !Number.isSafeInteger(perRow) || perRow < 1)
    throw Error('Dữ liệu đánh số trang không hợp lệ.')
  const stem = fileStem(snapshot)
  const orientation = width > height ? 'landscape' : 'portrait'
  const size: [number, number] = [width * .75, height * .75]
  const pdf = format === 'pdf' ? new (await import('jspdf')).jsPDF({ orientation, unit: 'pt', format: size, compress: true }) : null
  const zip = format === 'zip' ? new (await import('jszip')).default() : null
  let bytes = 0
  const scale = pdf ? Math.min(1.5, Math.sqrt(45_000_000 / (width * height)), 14000 / Math.max(width, height)) : 1
  for (const [i, pageId] of snapshot.pageOrder.entries()) {
    signal.throwIfAborted()
    const image = await renderPageBlob(doc, snapshot, pageId, { type: pdf ? 'jpg' : 'png', scale, quality: .94 })
    signal.throwIfAborted()
    bytes += image.size
    if (bytes > 190 * 1024 * 1024) throw Error('Tệp vượt 190 MiB. Hãy chia thành lô nhỏ hơn.')
    if (pdf) {
      if (i) pdf.addPage(size, orientation)
      pdf.addImage(new Uint8Array(await image.arrayBuffer()), 'JPEG', 0, 0, size[0], size[1], 'trang-' + i, 'FAST')
    }
    if (zip) zip.file(pageFilename(i, start, perRow), image)
    report(i + 1)
    await new Promise(resolve => setTimeout(resolve, 0))
  }
  signal.throwIfAborted()
  const blob = pdf ? pdf.output('blob') : await zip!.generateAsync({ type: 'blob', compression: 'STORE' })
  signal.throwIfAborted()
  return download(blob, stem + '.' + format)
}
