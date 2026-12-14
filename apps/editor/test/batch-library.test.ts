import {describe,it,expect,vi,beforeEach} from 'vitest'
import {indexPhotos,photoProblem,rowPhotos,type PhotoRef} from '../src/taki/batch/photos'
import {uploadCatalogCsv} from '../src/taki/batch/upload-catalog'
import {preparePhoto} from '../src/io/upload'
import {getUpload,type UploadInfo} from '../src/io/uploads'
import type {Asset} from '../src/doc/types'

vi.mock('../src/io/uploads',()=>({getUpload:vi.fn()}))
vi.mock('../src/io/upload',()=>({preparePhoto:vi.fn()}))
const item=(id:string,name:string):UploadInfo=>({id,name,addedAt:0,width:80,height:240})
const pic=(id:string):Asset=>({id,name:id,mime:'image/png',width:80,height:240,bytes:new Uint8Array([1])})
const field={key:'photo',label:'Ảnh',kind:'image',optional:true} as const
const local=new File(['a'],'Lớp.png',{type:'image/png'})
describe('ảnh cho dữ liệu hàng loạt',()=>{
  beforeEach(()=>{vi.resetAllMocks();vi.mocked(preparePhoto).mockResolvedValue(pic('file'))})
  it('ưu tiên tên đầy đủ rồi mới xét tên rút gọn, mã ảnh phân biệt hoa thường',async()=>{
    const photos=indexPhotos([new File(['a'],'Lớp.png.jpg')],[item('AbC','Lớp.png')])
    const cache=new Map<PhotoRef,Asset>()
    vi.mocked(getUpload).mockResolvedValue(pic('AbC'))
    for(const value of [' LỚP.PNG '.normalize('NFD'),'lớp','taki:AbC']){
      expect((await rowPhotos({photo:value},[field],photos,cache)).get(value)?.id).toBe('AbC')
    }
    expect(getUpload).toHaveBeenCalledTimes(1)
    expect(photoProblem('taki:abc',photos)).toContain('Thiếu ảnh')
  })
  it('chọn đúng tệp của lô khi trùng tên và báo ảnh mơ hồ trong cùng nguồn',async()=>{
    const uploads=[item('one','Lớp.png'),item('two','Lớp.png')]
    expect(photoProblem('Lớp',indexPhotos([],uploads))).toContain('Trùng tên')
    const both=indexPhotos([local],uploads)
    const result=await rowPhotos({photo:'Lớp.png'},[field],both,new Map())
    expect(result.get('Lớp.png')?.id).toBe('file')
    expect(getUpload).not.toHaveBeenCalled()
    expect(photoProblem('Lớp',indexPhotos([local,local],uploads))).toContain('Trùng tên')
  })
  it('báo ảnh đã gỡ và cho phép tải lại khi có dữ liệu',async()=>{
    const photos=indexPhotos([],[item('photo-id','A.png')]),cache=new Map<PhotoRef,Asset>()
    vi.mocked(getUpload).mockResolvedValueOnce(undefined).mockResolvedValueOnce(pic('photo-id'))
    await expect(rowPhotos({photo:'a'},[field],photos,cache)).rejects.toThrow('đã được gỡ')
    expect((await rowPhotos({photo:'a'},[field],photos,cache)).get('a')?.id).toBe('photo-id')
    expect((await rowPhotos({photo:'  '},[field],photos,cache)).size).toBe(0)
  })
  it('ghi CSV cho Excel với mã ổn định, tiếng Việt và tên có dấu phẩy hoặc dấu nháy',()=>{
    const csv=uploadCatalogCsv([item('AbC','Ảnh "Hà", mới.png'),item('B','=1+1.png')])
    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain('"Ảnh ""Hà"", mới.png","taki:AbC","80","240"')
    expect(csv).toContain('"\'=1+1.png","taki:B"')
  })
})
