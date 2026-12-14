import {useEffect, useState} from 'react'
import {listPhotoLooks, type PhotoLook} from './photo-looks'

export function usePhotoLooks(enabled = true) {
  const [items, setItems] = useState<PhotoLook[]>([])
  const [pending, setPending] = useState(enabled)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    if (!enabled) return
    let live = true
    setPending(true)
    setError('')
    listPhotoLooks().then(rows => {
      if (live) setItems(rows)
    }).catch(() => {
      if (live) setError('Chưa đọc được các hiệu ứng đã lưu trên thiết bị.')
    }).finally(() => { if (live) setPending(false) })
    return () => { live = false }
  }, [enabled, revision])
  return {items, pending, error, refresh: () => setRevision(n => n + 1)}
}
