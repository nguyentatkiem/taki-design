import {builtInLookIndex, lookKey, type PhotoLook} from '../photo-looks'
import { csvToFieldRows, parseSheetGrid } from '../../vendor/canvix/src/lib/templates/fields'

export const MAX_ROWS = 1000
export const MAX_BYTES = 2_000_000
export type Separator = ',' | ';' | '\t' | 'names'
export type Table = { headers: string[]; rows: string[][]; lines: number[] }
export type Field = { key: string; label: string; optional: boolean; kind?: 'image' | 'qr' | 'color' | 'look' }
export type TextFormat = {casing?:'original'|'upper'|'lower'|'title';prefix?:string;suffix?:string;trim?:boolean}
export const cropPositions = {
  center:[.5,.5], top:[.5,0], bottom:[.5,1], left:[0,.5], right:[1,.5],
  topLeft:[0,0], topRight:[1,0], bottomLeft:[0,1], bottomRight:[1,1]
} as const
export type CropPosition=keyof typeof cropPositions
export type Choice = { column: string; value: string; format?:TextFormat; crop?:CropPosition }

export function formatField(value:string,format?:TextFormat) {
  if(!format || !value.trim())return value
  let text=format.trim?value.trim():value
  if(format.casing==='upper')text=text.toLocaleUpperCase('vi')
  if(format.casing==='lower')text=text.toLocaleLowerCase('vi')
  if(format.casing==='title')text=text.toLocaleLowerCase('vi').replace(/(^|[\s-])(\p{L})/gu,(_,space,letter)=>space+letter.toLocaleUpperCase('vi'))
  return (format.prefix??'')+text+(format.suffix??'')
}
export type Selection = Record<string, Choice>
export type Values = Record<string, string>
export type RowProblem = {row:number; field:string; reason:string}

export function splitNotice(count: number) {
  return 'Có ' + count + ' dòng. Giới hạn mỗi danh sách là '+MAX_ROWS+' dòng.'
}

export function checkSize(text: string) {
  if (text.length > MAX_BYTES || new TextEncoder().encode(text).length > MAX_BYTES)
    throw Error('Danh sách vượt quá 2 MB. Hãy chia nhỏ tệp.')
  if (text.includes('\0')) throw Error('Hãy lưu tệp CSV dưới dạng UTF-8.')
}

// Validate the quote boundaries before the Canvix parser, keeping physical line
// numbers even when a quoted cell spans multiple lines. Quote literal commas
// in non-CSV input by collecting whole cells with their original delimiters.
function asCsv(text: string, separator: Exclude<Separator, 'names'>) {
  let line = 1, first = 1, start = 0, quoted = false, closed = false
  const lines: number[] = []
  const records: string[] = []
  let cells: string[] = []
  function push(end: number) {
    const cell = text.slice(start, end)
    cells.push(separator !== ',' && cell.includes(',') && !cell.startsWith('"') ? '"' + cell + '"' : cell)
    if (cells.length > 40) throw Error('Dòng ' + first + ' vượt giới hạn 40 cột.')
    start = end + 1
    closed = false
  }
  for (let i = 0; i <= text.length; i++) {
    const ch = text[i]
    const newline = ch === '\n' || ch === '\r'
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') i++
        else { quoted = false; closed = true }
      } else if (newline) {
        if (ch === '\r' && text[i + 1] === '\n') i++
        line++
      }
      continue
    }
    if (ch === separator) push(i)
    else if (newline || i === text.length) {
      push(i)
      if (cells.some(cell => (cell.startsWith('"') ? cell.slice(1, -1) : cell).trim())) {
        lines.push(first)
        records.push(cells.join(','))
        if (records.length > MAX_ROWS + 1) throw Error(splitNotice(records.length - 1))
      }
      cells = []
      if (ch === '\r' && text[i + 1] === '\n') i++
      start = i + 1
      first = ++line
    } else if (ch === '"' && i === start) quoted = true
    else if (closed || ch === '"') throw Error('Dòng ' + line + ', cột ' + (cells.length + 1) + ' có dấu nháy sai vị trí.')
  }
  if (quoted) throw Error('Dòng ' + first + ', cột ' + (cells.length + 1) + ' còn thiếu dấu nháy đóng.')
  return { records, lines }
}

export function readTable(raw: string, separator: Separator): Table {
  checkSize(raw)
  const text = raw.replace(/^\uFEFF/, '')
  if (separator === 'names') {
    const rows: string[][] = [], lines: number[] = []
    text.split(/\r\n|\r|\n/).forEach((name, index) => {
      if (name.trim()) { rows.push([name.trim()]); lines.push(index + 1) }
    })
    if (!rows.length) throw Error('Nhập ít nhất một tên.')
    if (rows.length > MAX_ROWS) throw Error(splitNotice(rows.length))
    return { headers: ['Họ tên'], rows, lines }
  }
  const { records, lines } = asCsv(text, separator)
  if (records.length > MAX_ROWS + 1) throw Error(splitNotice(records.length - 1))
  if (records.length < 2) throw Error('Cần một dòng tiêu đề và ít nhất một dòng dữ liệu.')
  const normalized = records.join('\n')
  if (normalized.length > MAX_BYTES) throw Error('Danh sách vượt giới hạn sau khi đổi dấu phân cách.')
  // asCsv validated the row and column limits and removed empty records.
  const [header, ...rows] = parseSheetGrid(normalized, ',')
  const headers = header.map(h => h.trim())
  const seen = new Set<string>()
  headers.forEach((h, i) => {
    if (!h) throw Error('Thiếu tiêu đề cột ' + (i + 1) + '.')
    const key = h.toLowerCase()
    if (seen.has(key)) throw Error('Trùng tiêu đề ở cột ' + (i + 1) + '.')
    seen.add(key)
  })
  rows.forEach((row, i) => {
    if (row.length !== headers.length)
      throw Error('Dòng ' + lines[i + 1] + ' có ' + row.length + ' ô, cần ' + headers.length + '.')
  })
  return { headers, rows, lines: lines.slice(1) }
}

export function editTableRow(table:Table, row:number, cells:string[], separator:Separator) {
  if (!cells.some(c=>c.trim())) throw Error('Dòng dữ liệu cần có ít nhất một ô có nội dung.')
  if (separator==='names' && /[\r\n]/.test(cells[0])) throw Error('Mỗi tên phải nằm trên một dòng.')
  const rows=table.rows.map((old,i)=>i===row?cells:old)
  const quote=(cell:string)=>cell.includes(separator)||/["\r\n]/.test(cell)?'"'+cell.replaceAll('"','""')+'"':cell
  const raw=separator==='names'?rows.map(c=>c[0]).join('\n'):
    [table.headers,...rows].map(record=>record.map(quote).join(separator)).join('\n')
  checkSize(raw)
  return {raw,table:{...table,rows}}
}

export const backgroundField:Field={key:'page-background',label:'Màu nền trang',kind:'color',optional:true}
export function backgroundColor(input:string) {
  const value=input.trim()
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)?value:undefined
}

export function mapRows(table: Table, fields: Field[], choices: Selection, allowBlank: boolean, looks: ReadonlyMap<string, PhotoLook> = builtInLookIndex) {
  const keys: string[] = [], indices: number[] = []
  const fixed: Values = Object.create(null)
  const issues: string[] = []
  for (const { key, label, optional } of fields) {
    const { column, value } = choices[key]
    if (!column && optional) continue
    if (column === 'fixed') fixed[key] = value
    else {
      const index = table.headers.indexOf(column.slice(1))
      if (!column.startsWith(':') || index < 0) issues.push('Chọn cột hoặc nhập giá trị chung cho ' + label + '.')
      else { keys.push(key); indices.push(index) }
    }
  }
  if (!issues.length && !keys.length) issues.push('Hãy ghép ít nhất một cột với nội dung trên mẫu.')
  const selected = table.rows.map(row => indices.map(i => row[i]))
  const { rows } = csvToFieldRows([keys, ...selected], keys)
  const problems: RowProblem[] = []
  const invalid = new Set<number>()
  let blanks = 0
  const values = rows.map((row, i) => {
    const record = { ...row, ...fixed }
    for (const field of fields) {
      if (record[field.key] === undefined) continue
      const value = field.kind ? record[field.key] : formatField(record[field.key],choices[field.key].format)
      record[field.key] = value
      if (field.kind === 'look') {
        if (value.trim() && !looks.has(lookKey(value)))
          problems.push({row:i, field:field.label, reason:'Không tìm thấy hiệu ứng “' + value + '”.'})
        continue
      }
      if (!value.trim()) {
        blanks++
        if (!allowBlank) problems.push({row:i,field:field.label,reason:'Ô trống.'})
      } else if (field.kind==='color' && !backgroundColor(value)) {
        problems.push({row:i,field:field.label,reason:'Mã màu cần có dạng #RGB hoặc #RRGGBB.'})
      } else if (value.length > 500 || /\{\{[^}]*\}\}/.test(value)) {
        problems.push({row:i,field:field.label,reason:value.length > 500 ? 'Vượt 500 ký tự.' : 'Còn biến chưa điền.'})
      }
    }
    return record
  })
  for (const problem of problems) invalid.add(problem.row)
  return { values, issues, invalid, blanks, problems }
}

export function serial(n: number) {
  return String(n).padStart(4, '0')
}

export function checkRange(start: number, count: number, pages: number, layers: number) {
  if (!Number.isSafeInteger(start) || start < 1 || start + count - 1 > 999999)
    throw Error('Chọn số bắt đầu từ 1 để số cuối không vượt 999999.')
  if (pages * count > 250 || layers * count > 100000)
    throw Error('Hãy chia lô nhỏ hơn để mỗi dự án có tối đa 250 trang và 100.000 lớp.')
}
