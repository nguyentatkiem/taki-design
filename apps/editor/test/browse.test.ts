import {describe,expect,it} from 'vitest'
import {browseHash,emptyFilters,findCards,matchingCampaigns,normalize,readBrowse,validDimensions,coverUrl} from '../src/taki/browse'
import {catalog} from '../src/taki/catalog'
import {readFileSync} from 'node:fs'

describe('TAKI DESIGN 0.7 · kho mẫu',()=>{
  it('giữ nguyên thứ tự kho, chỉ tính 961 bản gốc',()=>{
    expect(findCards('').map(c=>c.key)).toEqual(catalog.map(c=>c.key))
  })
  it.each([['thực đơn','thuc don'],[' THỰC-ĐƠN  ','thuc don'],['DANH THIẾP','danh thiep'],['chứng nhận','chung nhan']])('tìm tương đương %s và %s',(a,b)=>{
    expect(findCards(a)).toEqual(findCards(b));expect(findCards(a).length).toBeGreaterThan(0)
  })
  it.each([['menu','ot:food-menu-noodle-bar'],['name card','cv:business-card-pro'],['bằng khen','cv:certificate-appreciation'],['thumbnail','ot:pop-thumb-shout'],['ap phich','ot:sports-run-club-poster']])('tìm bằng từ thay thế %s',(query,key)=>{
    expect(findCards(query).some(c=>c.key===key)).toBe(true)
  })
  it.each([
    ['khai giang','hycanvas:course-launch-wide','training'],['tuyen sinh','hycanvas:music-lesson-flyer','enrollment'],
    ['live stream','vn:live-cover','livestream'],['phong kham','vn:clinic-appointment','clinic']
  ])('tìm mẫu và bộ chiến dịch theo nhu cầu %s',(query,key,kind)=>{
    expect(findCards(query).some(c=>c.key===key)).toBe(true)
    expect(matchingCampaigns(query)).toEqual([kind])
  })
  it('giữ tên tiếng Anh, giới hạn kết quả phòng khám trong nguồn phù hợp',()=>{
    expect(findCards('Main Street Startup Pitch')[0].name).toBe('Hồ sơ gọi vốn Main Street')
    expect(findCards('phòng khám','',{...emptyFilters(),source:['ot']})).toEqual([])
    expect(findCards('lịch khám').map(c=>c.key).sort()).toEqual(['vn:clinic-appointment','vn:clinic-week'])
    expect(matchingCampaigns('')).toEqual([])
  })
  it('xếp tên đầy đủ lên đầu và tách nguồn',()=>{
    expect(findCards('Giấy ghi nhận')[0].key).toBe('cv:certificate-appreciation')
    const hits = findCards('chứng nhận','',{...emptyFilters(),source:['ot','cv']})
    expect(hits.length).toBeGreaterThanOrEqual(7)
    expect(hits.some(c=>c.key === 'cv:gift-certificate')).toBe(true)
    expect(findCards('','',{...emptyFilters(),content:['fields']}).length).toBe(961)
  })
  it('kết hợp OR trong nhóm và AND khác nhóm',()=>{
    const result=findCards('','',{...emptyFilters(),source:['ot','cv'],ratio:['landscape','square'],content:['multi']})
    expect(result.length).toBeGreaterThan(0);expect(result.every(c=>c.pages>1 && c.w>=c.h)).toBe(true)
    expect(findCards('','Chứng nhận',{...emptyFilters(),source:['ot'],ratio:[],content:['fields']}).map(c=>c.key)).toEqual(['ot:certificate'])
  })
  it('truy vấn rỗng, yêu thích trống và khóa theo nguồn',()=>{
    expect(findCards('xyzzzz')).toEqual([])
    expect(findCards('','',emptyFilters(),new Set())).toEqual([])
    expect(findCards('','',emptyFilters(),new Set(['ot:business-card','cv:business-card-pro'])).map(c=>c.key).sort()).toEqual(['cv:business-card-pro','ot:business-card'])
  })
  it('khôi phục dấu và bộ lọc khi chia sẻ đường dẫn',()=>{
    const s=readBrowse('#/templates?q=th%E1%BB%B1c+%C4%91%C6%A1n&group=Ẩm+thực&ratio=portrait&source=ot&source=cv&source=cv&source=no')
    expect(readBrowse(browseHash(s))).toEqual(s);expect(s.filters.source).toEqual(['ot','cv'])
    expect(readBrowse('').section).toBe('home');expect(readBrowse('#/favorites').section).toBe('favorites')
  })
  it('mỗi ảnh đại diện là dữ liệu WebP của đúng biến thể',()=>{
    const paths=catalog.flatMap(c=>(c.key.startsWith('cv:')?['base','aurora','ink']as const:['base']as const).map(style=>coverUrl(c,style)))
    expect(new Set(paths).size).toBe(1205)
    for(const file of paths)expect(readFileSync('pilot-public/'+file).toString('ascii',8,12)).toBe('WEBP')
  })
  it.each([[0,20,false],[100.5,10,false],[15001,50,false],[NaN,1,false],[1200,628,true],[1,15000,true]])('kiểm tra khổ tùy chỉnh %s × %s',(w,h,ok)=>{
    expect(validDimensions(Number(w),Number(h))).toBe(ok)
  })
})

