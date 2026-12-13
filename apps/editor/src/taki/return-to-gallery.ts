import {readBrowse} from './browse'

const storageKey = 'taki:last-gallery'
let fallback = '#/templates'
export function rememberGallery(hash:string){
  fallback=hash
  try{sessionStorage.setItem(storageKey,hash)}catch{/* Session storage may be disabled. */}
}
export function galleryReturn(){
  let hash=fallback
  try{hash=sessionStorage.getItem(storageKey)||fallback}catch{}
  return /^#\/(home|templates|hycanvas|personal|projects|favorites)(\?|$)/.test(hash)?hash:'#/templates'
}
export function galleryLabel(){
  if(galleryReturn()==='#/hycanvas')return 'Mẫu HyCanvas'
  return {home:'Trang chủ',personal:'Mẫu của tôi',templates:'Kho mẫu',projects:'Dự án',favorites:'Yêu thích',brand:'Bộ nhận diện',trash:'Thùng rác',settings:'Cài đặt'}[readBrowse(galleryReturn()).section]
}

