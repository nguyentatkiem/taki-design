import {useEffect, useMemo, useRef, useState} from 'react'
import type {DesignDoc} from '../../doc/design'
import type {DesignSnapshot} from '../../doc/types'
import {renderPageBlob} from '../../export/render'
import {ensureFont} from '../../fonts/fonts'
import {createIndependentDesign, persistDesignNow} from '../../io/designs'
import {Modal} from '../Modal'
import {mapRows, serial, type Field, type Selection, type Table} from './data'
import {findFields, prepareBatch} from './prepare'
import {exportBatch, type BatchFormat} from './output'
import {InputList, emptyInput, type Input} from './InputList'
import './batch.css'

type Props = { doc: DesignDoc; active?: string | null; onClose: () => void; onCreated: (id: string) => void }
type Output = BatchFormat | 'project'
const message = (e: unknown) => e instanceof Error ? e.message : 'Hãy kiểm tra dữ liệu rồi thử lại.'

function Preview({doc, snapshot, page}: {doc: DesignDoc; snapshot: DesignSnapshot; page: string}) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true, current = ''
    setUrl('')
    setFailed(false)
    const timer = setTimeout(async () => {
      const {width, height} = snapshot.meta
      try {
        const blob = await renderPageBlob(doc, snapshot, page, {type: 'png', scale: Math.min(1, 1250 / Math.max(width, height))})
        if (live) {
          current = URL.createObjectURL(blob)
          setUrl(current)
        }
      } catch { if (live) setFailed(true) }
    }, 50)
    return () => { live = false; clearTimeout(timer); if (current) URL.revokeObjectURL(current) }
  }, [doc, snapshot, page])
  return <div className="batch-paper">
    {url ? <img src={url} alt="Bản xem trước thiết kế"/> :
      <span role="status">{failed ? 'Không thể hiển thị trang này.' : 'Đang dựng trang…'}</span>}
  </div>
}

function guessColumns(fields: Field[], table: Table, single: boolean): Selection {
  const first = fields.find(f => f.key === 'recipient_name') ?? fields.find(f => !f.optional)
  return Object.fromEntries(fields.map(field => {
    const match = single ? (field === first ? table.headers[0] : undefined) :
      table.headers.find(h => [field.key, field.label.toLowerCase()].includes(h.toLowerCase()))
    const column = match ? ':' + match : field.optional ? '' : 'fixed'
    return [field.key, {column, value: ''}]
  }))
}

export function BatchDialog({doc, active, onClose, onCreated}: Props) {
  const source = useMemo(() => doc.toSnapshot(), [doc])
  const [onePage, setOnePage] = useState(Boolean(active))
  const pages = useMemo(() => onePage && active ? [active] : source.pageOrder, [active, onePage, source])
  const {fields, required, extra, bindings} = useMemo(() => findFields(source, pages), [source, pages])
  const [fontsReady, setFontsReady] = useState(false)
  const [input, setInput] = useState(emptyInput)
  const [table, setTable] = useState<Table>()
  const [choices, setChoices] = useState<Selection>({})
  const [allowBlank, setAllowBlank] = useState(false)
  const [start, setStart] = useState(1)
  const [row, setRow] = useState(0)
  const [page, setPage] = useState(0)
  const [output, setOutput] = useState<Output>('zip')
  const [busy, setBusy] = useState<'exporting' | 'saving' | null>(null)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [success, setSuccess] = useState(false)
  const job = useRef<AbortController | null>(null)
  const previous = useRef<string>('')

  useEffect(() => {
    let live = true
    const layers = Object.values(source.elements)
    Promise.all(layers.map(el => el.type === 'text' ? ensureFont(el.fontFamily, el.fontWeight, el.italic) : null))
      .then(() => { if (live) setFontsReady(true) })
    return () => { live = false; job.current?.abort() }
  }, [source])

  function clearFeedback() {
    setError('')
    setStatus('')
    setSuccess(false)
  }
  function showMapping(next: Input, parsed: Table) {
    const signature = JSON.stringify([pages, next.separator, parsed.headers])
    if (previous.current !== signature) setChoices(guessColumns(fields, parsed, next.separator === 'names'))
    previous.current = signature
    setInput(next)
    setAllowBlank(false)
    setRow(0)
    setPage(0)
    setTable(parsed)
    clearFeedback()
  }
  function editInput(nextBatch = false) {
    if (nextBatch) {
      setStart(start + (table?.rows.length ?? 0))
      setInput({...emptyInput, separator: input.separator})
    }
    setTable(undefined)
    setRow(0)
    setPage(0)
    clearFeedback()
  }
  const checked = useMemo(() => {
    if (!table || !fontsReady) return null
    const mapped = mapRows(table, fields, choices, allowBlank)
    if (!mapped.values.length || mapped.issues.length) return {mapped}
    try {
      return {mapped, prepared: prepareBatch(source, pages, bindings, mapped.values, start)}
    } catch (e) { return {mapped, issue: message(e)} }
  }, [table, fields, bindings, choices, allowBlank, fontsReady, source, pages, start])
  const prepared = checked?.prepared
  const mapped = checked?.mapped
  const rowCount = table?.rows.length ?? 0
  const total = pages.length * rowCount
  const view = prepared?.snapshot ?? source
  const viewId = prepared ? view.pageOrder[row * pages.length + page] : pages[page]
  const issue = checked?.issue || mapped?.issues[0]
  const badRows = new Set([...(mapped?.invalid ?? []), ...(prepared?.overflow ?? [])])
  const firstBad = Math.min(...badRows)
  const valid = Boolean(prepared && !badRows.size && !issue)

  async function run() {
    if (!prepared || !valid || busy || job.current) return
    const controller = new AbortController()
    job.current = controller
    clearFeedback()
    setProgress(0)
    try {
      if (output === 'project') {
        setBusy('saving')
        if (active) await persistDesignNow(doc)
        controller.signal.throwIfAborted()
        const id = await createIndependentDesign(prepared.snapshot, [...doc.assets.values()])
        onCreated(id)
      } else {
        setBusy('exporting')
        const saved = await exportBatch(doc, prepared.snapshot, output, controller.signal, setProgress)
        if (saved) {
          setSuccess(true)
          setStatus('Đã xuất ' + total + ' trang · ' + serial(start) + '–' + serial(start + rowCount - 1))
        } else setStatus('Đã hủy lưu tệp.')
      }
    } catch (e) {
      if (controller.signal.aborted) setStatus('Đã hủy xuất. Danh sách vẫn ở đây để thử lại.')
      else setError(message(e))
    } finally {
      setBusy(null)
      job.current = null
    }
  }

  function fieldInput(field: Field) {
    if (!table) return null
    const {key, label, optional} = field
    const choice = choices[key]
    function update(patch: Partial<typeof choice>) {
      setChoices({...choices, [key]: {...choice, ...patch}})
      setAllowBlank(false)
      clearFeedback()
    }
    const value = table.rows[row][table.headers.indexOf(choice.column.slice(1))]
    return <div className="batch-field" key={key}>
      <label><span title={label}>{label}</span>
        <select aria-label={label} value={choice.column} onChange={e => update({column: e.target.value})}>
          {optional && <option value="">Giữ nguyên</option>}
          {table.headers.map(h => <option key={h} value={':' + h}>{h}</option>)}
          <option value="fixed">Giá trị chung</option>
        </select>
      </label>
      {choice.column === 'fixed' ? <input aria-label={'Giá trị chung · ' + label} value={choice.value} maxLength={500}
        placeholder="Nhập nội dung cho cả lô" onChange={e => update({value: e.target.value})}/> :
        choice.column && <span className="batch-value" title={value}>{value || 'Ô trống'}</span>}
    </div>
  }
  return <Modal wide title="Tạo hàng loạt" onClose={() => { if (!busy) onClose() }}>
    <div className="batch-workspace" onKeyDown={e => e.stopPropagation()}>
      <div className="batch-stage">
        <div className="batch-caption">
          <strong>{source.meta.title}</strong>
          <span>{source.meta.width} × {source.meta.height} px</span>
        </div>
        <Preview doc={doc} snapshot={view} page={viewId}/>
        <div className="batch-pager">
          {table && <><button aria-label="Bản trước" disabled={row === 0 || !!busy} onClick={() => setRow(row - 1)}>‹</button>
            <select aria-label="Xem bản ghi" value={row} disabled={!!busy} onChange={e => setRow(Number(e.target.value))}>
              {table.rows.map((_, i) => <option key={i} value={i}>Bản {serial(start + i)} · Dòng {table.lines[i]}</option>)}
            </select>
            <button aria-label="Bản sau" disabled={row === rowCount - 1 || !!busy} onClick={() => setRow(row + 1)}>›</button></>}
          {pages.length > 1 && <select aria-label="Xem trang" value={page} onChange={e => setPage(+e.target.value)}>
            {pages.map((id, i) => <option key={id} value={i}>Trang {i + 1} / {pages.length}</option>)}
          </select>}
          {!table && pages.length === 1 && <span>Trang mẫu</span>}
        </div>
      </div>
      {!table ? <InputList draft={input} fields={fields} pageCount={active ? source.pageOrder.length : 0}
        onePage={onePage} onScope={single => { setOnePage(single); setPage(0) }} onReady={showMapping}/> :
      <fieldset className="batch-mapping" disabled={!!busy}>
        <div className="batch-summary"><strong>{rowCount} bản · {total} trang</strong>
          <button onClick={() => editInput()}>Sửa danh sách</button></div>
        <p title={input.name}>{input.name || 'Danh sách đã dán'} · {table.headers.length} cột</p>
        <label>Số bắt đầu<input type="number" value={start || ''} min="1" max="999999" onChange={e => { setStart(Number(e.target.value)); clearFeedback() }}/></label>
        <div className="batch-column-title"><strong>Nội dung trên mẫu</strong><strong>Cột dữ liệu</strong></div>
        {!required.length && <p>Chọn cột cho từng lớp chữ cần thay. Các lớp còn lại giữ nguyên nội dung.</p>}
        {required.map(fieldInput)}
        {extra.length > 0 && (required.length ? <details><summary>Các lớp chữ khác ({extra.length})</summary>{extra.map(fieldInput)}</details> : extra.map(fieldInput))}
        {mapped && mapped.blanks > 0 && <label className="batch-blank"><input type="checkbox" checked={allowBlank}
          onChange={e => { setAllowBlank(e.target.checked); clearFeedback() }}/>Cho phép để trống {mapped.blanks} ô</label>}
        {badRows.size > 0 && <button className="batch-warning" onClick={() => setRow(firstBad)}>
          {badRows.size} bản cần sửa · Xem dòng {table.lines[firstBad]}</button>}
        {!!prepared?.overflow.length && <p role="alert">Chữ quá dài ở dòng {table.lines[prepared.overflow[0]]}. Rút gọn nội dung hoặc nới rộng khung chữ.</p>}
        {!!prepared?.reduced.length && <button className="batch-note" onClick={() => setRow(prepared.reduced[0])}>
          Đã thu nhỏ chữ ở {prepared.reduced.length} bản để vừa khung. Xem bản đầu tiên</button>}
        {issue && <p role="alert">{issue}</p>}
      </fieldset>}
    </div>
    {table && <div className="batch-footer">
      {busy === 'exporting' ? <><progress max={total} value={progress}/><span>{progress === total ? 'Đang đóng gói…' : 'Đang xuất ' + progress + ' / ' + total}</span>
        <button onClick={() => job.current?.abort()}>Hủy xuất</button></> :
      <><div className="batch-result">
        {error ? <span role="alert">{error}</span> : <span role="status">{status || (valid ? rowCount + ' bản hợp lệ' : 'Kiểm tra cột dữ liệu')}</span>}
        {success && <button onClick={() => editInput(true)}>Nhập lô tiếp theo</button>}
      </div>
      <select aria-label="Đầu ra" value={output} disabled={!!busy} onChange={e => { setOutput(e.target.value as Output); clearFeedback() }}>
        <option value="zip">Ảnh PNG · ZIP</option><option value="pdf">PDF nhiều trang</option><option value="project">Dự án chỉnh sửa được</option>
      </select>
      <button className="tk-primary" disabled={!valid || !!busy} onClick={() => void run()}>
        {busy ? 'Đang tạo…' : output === 'project' ? 'Tạo dự án mới' : output === 'pdf' ? 'Xuất PDF' : 'Xuất ZIP'}</button></>}
    </div>}
  </Modal>
}
