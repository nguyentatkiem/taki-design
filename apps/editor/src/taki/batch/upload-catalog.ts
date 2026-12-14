import {download} from '../download'
import type {UploadInfo} from '../../io/uploads'

import {spreadsheetCsv} from './report-csv'

export function uploadCatalogCsv(items:UploadInfo[]) {
  const rows=[['Tên ảnh','Mã ảnh','Chiều rộng','Chiều cao'],
    ...items.map(item=>[item.name,'taki:'+item.id,String(item.width),String(item.height)])]
  return spreadsheetCsv(rows)
}

export function downloadUploadCatalog(items:UploadInfo[]) {
  return download(new Blob([uploadCatalogCsv(items)],{type:'text/csv;charset=utf-8'}),'TAKI-danh-muc-anh.csv')
}
