// Ship the worker and its offline CPU engine from the versions in package-lock.
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
const require = createRequire(import.meta.url)
const dest = fileURLToPath(new URL('../apps/editor/pilot-public/ocr/', import.meta.url))
await mkdir(dest, {recursive:true})
for (const [pkg, files] of [
  ['tesseract.js', [['dist/worker.min.js','worker.min.js'], ['dist/worker.min.js.LICENSE.txt','worker.min.js.LICENSE.txt'], ['LICENSE.md','Tesseract-LICENSE.txt']]],
  ['tesseract.js-core', [['tesseract-core-lstm.wasm.js','tesseract-core-lstm.wasm.js'], ['LICENSE','Core-LICENSE.txt']]],
]) {
  const directory = dirname(require.resolve(pkg + '/package.json'))
  for (const [src, name] of files) await copyFile(join(directory,src),join(dest,name))
}

const sources = JSON.parse(await readFile(new URL('../TAKI-sources.lock.json', import.meta.url), 'utf8'))
for (const lang of ['vie', 'eng']) {
  const data = await readFile(new URL('../resources/ocr/' + lang + '.traineddata', import.meta.url))
  const digest = createHash('sha256').update(data).digest('hex')
  if (digest !== sources.ocr.data[lang].sha256) throw Error('Mô hình OCR bị hỏng: ' + lang)
  await writeFile(join(dest, lang + '.traineddata.gz'), gzipSync(data, { level: 9 }))
}
