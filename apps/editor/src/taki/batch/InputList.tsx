import {useRef, useState} from 'react'
import {Icon} from '../../ui/icons'
import {download} from '../download'
import {checkSize, MAX_BYTES, readTable, type Separator, type Field, type Table} from './data'

export type Input = { raw: string; separator: Separator; name: string }
export const emptyInput: Input = {raw: '', separator: ',', name: ''}

interface Props {
  draft: Input
  fields: Field[]
  pageCount: number
  onePage: boolean
  onScope: (single: boolean) => void
  onReady: (input: Input, table: Table) => void
}

export function InputList({draft, fields, pageCount, onePage, onScope, onReady}: Props) {
  const [input, setInput] = useState(draft)
  const [editing, setEditing] = useState(Boolean(draft.raw))
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const {raw, separator} = input
  const names = separator === 'names'

  function change(patch: Partial<Input>) {
    setInput({...input, ...patch})
    setError('')
  }
  function read(value: Input) {
    try {
      const table = readTable(value.raw, value.separator)
      if (value.separator === ',' && table.headers.length === 1 && /[;\t]/.test(table.headers[0]))
        throw Error('Kiểm tra dấu phân cách cột. Bạn có thể chọn dấu chấm phẩy hoặc Tab.')
      onReady(value, table)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Hãy kiểm tra danh sách.')
    }
  }
  async function upload(f: File) {
    setReading(true)
    change({raw: '', name: f.name})
    try {
      if (f.size > MAX_BYTES) throw Error('Tệp vượt quá 2 MB. Hãy chia nhỏ tệp.')
      const text = new TextDecoder('utf-8', {fatal: true}).decode(await f.arrayBuffer())
      checkSize(text)
      const value = {raw: text, name: f.name, separator}
      setEditing(true)
      setInput(value)
      read(value)
    } catch (e) {
      setError(e instanceof TypeError ? 'Hãy lưu lại tệp ở định dạng CSV UTF-8.' : (e as Error).message)
    } finally {
      setReading(false)
    }
  }
  async function sample() {
    const keys = fields.filter(f => !f.optional).map(f => f.key)
    if (!keys.length) keys.push('noi_dung')
    const example: Record<string, string> = {
      recipient_name: 'Nguyễn Minh Hà', program: 'AI Business Systems', hours: '18', date: '12/12/2026',
      full_name: 'Đặng Việt Anh', job_title: 'Giám đốc', company: 'Công ty minh họa', phone: '0900000000', email: 'anh@example.org'
    }
    const csv = '\uFEFF' + keys.join(',') + '\r\n' + keys.map(k => Object.hasOwn(example, k) ? example[k] : 'Ví dụ').join(',') + '\r\n'
    try { await download(new Blob([csv], {type: 'text/csv;charset=utf-8'}), 'TAKI-mau.csv') }
    catch { setError('Chưa lưu được CSV mẫu.') }
  }
  return <div className="batch-input">
    <h3>Nhập danh sách</h3>
    <p>Mỗi dòng tạo một bản. Tối đa 50 dòng mỗi lô và 2 MB mỗi tệp.</p>
    {pageCount > 1 && <label>Trang nguồn
      <select value={onePage ? 'one' : 'all'} disabled={reading} onChange={e => onScope(e.target.value === 'one')}>
        <option value="one">Chỉ trang đang mở</option><option value="all">Cả {pageCount} trang</option>
      </select>
    </label>}
    <div className="batch-switch">
      <button disabled={reading} aria-pressed={!names} onClick={() => change({separator: ','})}>Bảng dữ liệu</button>
      <button disabled={reading} aria-pressed={names} onClick={() => change({separator: 'names'})}>Mỗi dòng một tên</button>
    </div>
    {!names && <label>Phân cách cột
      <select value={separator} disabled={reading} onChange={e => change({separator: e.target.value as Separator})}>
        <option value=",">Dấu phẩy (,)</option><option value=";">Dấu chấm phẩy (;)</option><option value={'\t'}>Tab · Excel</option>
      </select>
    </label>}
    <input ref={file} type="file" hidden accept=".csv,.txt,.tsv,text/csv,text/plain"
      onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void upload(f) }}/>
    <button className="batch-upload" disabled={reading || !fields.length} onClick={() => file.current?.click()}>
      <Icon name="bulk" size={24}/><strong>{reading ? 'Đang đọc…' : names ? 'Chọn tệp danh sách' : 'Chọn tệp CSV'}</strong>
      <span>Đọc trên thiết bị · UTF-8</span>
    </button>
    {!names && <div className="batch-links">
      <button onClick={() => setEditing(!editing)}>{editing ? 'Thu gọn ô nhập' : 'Dán bảng dữ liệu'}</button>
      <button onClick={sample}>Tải CSV mẫu</button>
    </div>}
    {(editing || names) && <>
      <textarea aria-label="Nội dung danh sách" disabled={reading} spellCheck={false} value={raw}
        placeholder={names ? 'Nguyễn Minh Hà\nĐặng Hoàng Ánh' : 'Dòng đầu chứa tên các cột'}
        onChange={e => change({raw: e.target.value, name: ''})}/>
      <button className="tk-primary" disabled={!raw.trim() || !fields.length || reading} onClick={() => read(input)}>Ghép cột và xem trước</button>
    </>}
    {!fields.length && <p role="alert">Hãy thêm hoặc mở khóa một lớp chữ trên trang nguồn.</p>}
    {error && <p role="alert">{error}</p>}
  </div>
}
