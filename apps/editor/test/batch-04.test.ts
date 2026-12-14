import {readFileSync} from 'node:fs'
import {describe, expect, it} from 'vitest'
import {checkRange, mapRows, readTable, type Field} from '../src/taki/batch/data'
import {fileNames,pageFilename} from '../src/taki/batch/output'
import {findFields} from '../src/taki/batch/prepare'
import {catalog, initialValues, resolveCard} from '../src/taki/catalog'
import {makeTemplate} from '../src/templates'
import {DesignDoc} from '../src/doc/design'

describe('Danh sách cho thiết kế hàng loạt', () => {
  it('loại BOM, giữ dấu tiếng Việt, dấu phẩy, nháy đôi, CRLF, dòng gốc và số 0 đầu', () => {
    const raw = '\ufeffTên,Điện thoại\r\n"Chi, ""An""\r\nA",0900\r\n\r\nHà,002'
    expect(readTable(raw, ',')).toEqual({
      headers: ['Tên', 'Điện thoại'], rows: [['Chi, "An"\r\nA', '0900'], ['Hà', '002']], lines: [2, 5]
    })
  })
  it.each([';', '\t'] as const)('chuẩn hóa phân cách %s ngoài dấu nháy', sep => {
    const text = 'a' + sep + 'b\nHà, Chi' + sep + '"Một' + sep + 'hai"'
    expect(readTable(text, sep).rows).toEqual([['Hà, Chi', 'Một' + sep + 'hai']])
  })
  it('không bỏ tên đầu tiên hoặc gộp hai người trùng tên', () => {
    const data = readTable('Lan, Anh\n\nLan, Anh\n', 'names')
    expect(data.rows).toEqual([['Lan, Anh'], ['Lan, Anh']])
    expect(data.lines).toEqual([1, 3])
  })
  it.each([
    ['A, a\n1,2', 'Trùng'], ['a,b\n1,2\n3', 'Dòng 3'], ['a,b\n1,"x', 'nháy đóng'],
    ['a,b\n1,"x"y', 'sai vị trí'], ['a,b\n1,y"z', 'sai vị trí'], ['a,\n1,2', 'tiêu đề'],
    ['a\n' + '1\n'.repeat(1001), '1001 dòng'], ['a\n' + '1,'.repeat(40) + '2', '40 cột'],
    ['a\n' + 'ế'.repeat(666667), '2 MB']
  ])('chặn lỗi bảng dữ liệu số %#', (raw, error) => {
    expect(() => readTable(raw, ',')).toThrow(error)
  })
  it('cho phép đúng 50 hàng và 40 cột', () => {
    const header = Array.from({length: 40}, (_, i) => 'c' + i).join(',')
    expect(readTable(Array(51).fill(header).join('\n'), ',').rows).toHaveLength(50)
  })
  it('ghép cột tùy chọn, bỏ cột dư, xác nhận ô trống và chặn giá trị quá dài', () => {
    const fields: Field[] = ['recipient_name','hours'].map(key => ({key, label: key, optional: false}))
    const choices = {recipient_name: {column: ':Tên', value: ''}, hours: {column: 'fixed', value: '018'}}
    const table = readTable('Tên,Dư\nLan,khác\n,a\n' + 'b'.repeat(501) + ',test', ',')
    const mapped = mapRows(table, fields, choices, false)
    expect(mapped.values[0]).toEqual({recipient_name:'Lan', hours:'018'})
    expect([...mapped.invalid]).toEqual([1, 2])
    expect([...mapRows(table, fields, choices, true).invalid]).toEqual([2])
  })
  it('đánh số toàn cục và ngăn vượt giới hạn thiết kế', () => {
    expect(pageFilename(0, 51, 1)).toBe('0051.png')
    expect(pageFilename(3, 51, 2)).toBe('0052-p02.png')
    expect(() => checkRange(1, 50, 5, 2000)).not.toThrow()
    expect(() => checkRange(1, 50, 6, 100)).toThrow('250 trang')
    expect(() => checkRange(0, 20, 1, 100)).toThrow('số bắt đầu')
  })
  it('giữ liên kết ở 12 mẫu Canvix × 3 kiểu phối và 312 mẫu Việt, tách đúng lớp khi sửa tay và hoàn tác được', async () => {
    let total = 0
    for (const card of catalog.filter(c => c.fields.length > 0 && !c.fields[0].startsWith('q_'))) {
      for (const style of (card.key.startsWith('vn:') ? ['base'] as const : ['base', 'ink', 'aurora'] as const)) {
        const pack = JSON.parse(readFileSync('pilot-public/packs/' + card.pack + '.json', 'utf8'))
        const def = resolveCard(card, style, initialValues(card), pack)
        const {snapshot} = await makeTemplate(def).build()
        const data = findFields(snapshot, snapshot.pageOrder)
        expect(data.required.map(f => f.key).sort()).toEqual([...card.fields].sort())
        const doc = new DesignDoc()
        doc.load(snapshot)
        const id = Object.values(snapshot.elements).find(el => el.type === 'text' && el.takiPattern)!.id
        doc.updateElement(id, {color: '#101010'})
        expect(doc.snapshot.elements[id]).toHaveProperty('takiPattern')
        doc.undo.stopCapturing()
        doc.updateElement(id, {text: 'Sửa tay'})
        expect(doc.snapshot.elements[id]).not.toHaveProperty('takiPattern')
        doc.undo.undo()
        expect(doc.snapshot.elements[id]).toHaveProperty('takiPattern')
        doc.destroy()
        total++
      }
    }
    expect(total).toBe(348)
  })
})

describe('Lô lớn và tên tệp theo dữ liệu', () => {
  it('đọc đúng 1.000 bản ghi với số dòng gốc', () => {
    const data = readTable('ID\n'+Array.from({length:1000},(_,i)=>'HV'+i).join('\n'), ',')
    expect(data.rows).toHaveLength(1000)
    expect(data.lines.at(-1)).toBe(1001)
    const mapped=mapRows(data,[{key:'id',label:'ID',optional:false}],{id:{column:':ID',value:''}},false)
    expect(mapped.values.at(-1)).toEqual({id:'HV999'})
  })
  it('tránh tên trùng sau khi thay dấu phân cách thư mục hoặc chuẩn hóa Unicode', () => {
    const sample = (rows:string[][]) => ({headers:['Tên'], rows, lines:rows.map((_,i)=>i+2)})
    expect(fileNames(sample([['Hà/A']]),'{Tên}')).toEqual(['Hà-A'])
    expect(()=>fileNames(sample([['Hà/A'],['Ha\u0300-A']]),'{Tên}')).toThrow('dòng 3')
    expect(()=>fileNames(sample([['CON']]),'{Tên}')).toThrow('dòng 2')
    expect(()=>fileNames(sample([['HV01']]),'{ID}')).toThrow('ID')
  })
})
