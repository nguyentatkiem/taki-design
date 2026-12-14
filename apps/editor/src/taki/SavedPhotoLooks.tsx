import {useState} from 'react'
import type {ImageElement} from '../doc/types'
import {useEditor} from '../editor/Editor'
import {deletePhotoLook, savePhotoLook} from './photo-looks'
import {usePhotoLooks} from './use-photo-looks'

export function SavedPhotoLooks({photo}: {photo: ImageElement}) {
  const editor = useEditor()
  const library = usePhotoLooks()
  const [name, setName] = useState('')
  const [selected, setSelected] = useState('')
  const [writing, setWriting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const look = library.items.find(item => item.name === selected)
  async function change(remove: boolean) {
    if (writing) return
    setWriting(true)
    setError('')
    setStatus('')
    try {
      if (remove) {
        await deletePhotoLook(selected)
        setStatus('Đã xóa hiệu ứng “' + selected + '” khỏi danh sách.')
        setSelected('')
      } else {
        const saved = await savePhotoLook(name, photo.filters)
        setSelected(saved.name)
        setName('')
        setStatus('Đã lưu hiệu ứng “' + saved.name + '”.')
      }
      setConfirmDelete(false)
      library.refresh()
    } catch (e) { setError(e instanceof Error ? e.message : 'Chưa ghi được thay đổi.') }
    finally { setWriting(false) }
  }
  return <details className="photo-options"><summary>Hiệu ứng của tôi</summary>
    <fieldset className="saved-photo-form" disabled={writing}>
      <label>Tên hiệu ứng mới<input value={name} maxLength={64} placeholder="Ví dụ: Chân dung ấm"
        onChange={e => {setName(e.target.value); setError('')}}/></label>
      <button disabled={!name.trim()} onClick={() => void change(false)}>Lưu hiệu ứng hiện tại</button>
      {library.items.length > 0 && <><label>Hiệu ứng đã lưu<select value={selected}
        onChange={e => {setSelected(e.target.value); setConfirmDelete(false); setError(''); setStatus('')}}>
        <option value="">Chọn hiệu ứng</option>
        {library.items.map(item => <option key={item.name}>{item.name}</option>)}
      </select></label>
      {look && <div className="studio-options">
        <button onClick={() => {
          editor.doc.undo.stopCapturing()
          editor.update(photo.id, {filters: structuredClone(look.filters)})
          editor.doc.undo.stopCapturing()
          setStatus('Đã áp dụng “' + look.name + '”.')
        }}>Áp dụng cho ảnh này</button>
        <button onClick={() => setConfirmDelete(true)}>Xóa hiệu ứng đã lưu</button>
      </div>}
      {confirmDelete && look && <div><p>Xóa “{look.name}” khỏi danh sách trên thiết bị?</p>
        <button onClick={() => void change(true)}>Xác nhận xóa hiệu ứng</button>{' '}
        <button onClick={() => setConfirmDelete(false)}>Giữ lại</button></div>}</>}
    </fieldset>
    {status && <p role="status">{status}</p>}
    {(error || library.error) && <p role="alert">{error || library.error}</p>}
    {library.error && <button onClick={library.refresh}>Đọc lại hiệu ứng</button>}
  </details>
}
