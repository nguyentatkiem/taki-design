import {readFile, writeFile, mkdir, stat, cp} from 'node:fs/promises'
import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import JSZip from 'jszip'

const root = fileURLToPath(new URL('../', import.meta.url))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const files = JSON.parse(await readFile(resolve(root, 'resources/index.json'), 'utf8'))
for (const {name, hash} of files) {
  if (!/^[a-z]+-\d+\.zip$/.test(name)) throw Error('Tên gói không hợp lệ')
  const data = await readFile(resolve(root, 'resources', name))
  if (sha(data) !== hash) throw Error('Hãy tải lại gói tài nguyên ' + name)
  const archive = await JSZip.loadAsync(data)
  for (const file of Object.values(archive.files)) {
    if (file.dir) continue
    if (!/^(apps\/(editor\/(public\/library|pilot-public\/(covers|fonts))|site\/public)\/)[\w./-]+\.(woff2|webp|png|jpe?g|avif|svg|gif|ico)$/i.test(file.name) ||
        file.name.includes('..') || file.unsafeOriginalName !== file.name) throw Error('Đường dẫn gói không hợp lệ ' + file.name)
    const dest = resolve(root, file.name)
    const bytes = await file.async('nodebuffer')
    const current = await stat(dest).catch(() => null)
    if (current?.size === bytes.length && sha(await readFile(dest)) === sha(bytes)) continue
    await mkdir(dirname(dest), {recursive:true})
    await writeFile(dest, bytes)
  }
}
console.log('Đã kiểm tra và giải nén',files.length,'gói tài nguyên.')


// PDF.js needs these files at runtime for documents with standard fonts, CMaps or encoded images.
for (const part of ['standard_fonts','cmaps','wasm','iccs']) {
  await cp(resolve(root,'node_modules/pdfjs-dist',part), resolve(root,'apps/editor/pilot-public/pdf-resources',part), {recursive:true})
}

await import('./ocr-resources.mjs')
