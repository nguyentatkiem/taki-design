"""Exercise image search and preview, approval, undo, and saved structural edits in the production editor."""
import io, json, os, tempfile, threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path(__file__).resolve().parents[1]
dist=root/'dist/app'
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=dist))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1450,'height':950})
    page.set_default_timeout(15000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    button=lambda name:page.get_by_role('button',name=name,exact=True)
    page.goto(origin+'/#/home')
    button('Tìm mẫu bằng ảnh').click()
    file=Path(tmp)/'reference.jpg'
    with Image.open(dist/'covers/ot-riso-cutflower-show-base.webp') as im:
        im.thumbnail((290,290));im.convert('RGB').save(file,quality=80)
    page.get_by_label('Chọn ảnh tham chiếu').set_input_files(file)
    expect(page.get_by_text('961 mẫu được so sánh')).to_be_visible()
    results=page.locator('.visual-results button')
    expect(results.first).to_have_attribute('data-key','ot:riso-cutflower-show')
    page.get_by_label('Ưu tiên').select_option('layout')
    expect(results.first).to_have_attribute('data-key','ot:riso-cutflower-show')
    results.first.click()
    expect(button('Dùng mẫu này')).to_be_visible()
    button('Dùng mẫu này').click();expect(page.locator('.page-stage').first).to_be_visible()
    print('PASS uploaded recompressed poster ranks first across 961 covers and opens an editable project',flush=True)

    page.goto(origin+'/#/home')
    fixture=json.loads((root/'qa/fixtures-projects/legacy.taki.json').read_text())
    data=fixture['data'];base=data['pages'][0][1][2]
    data['pages']=[[{'type':'solid','color':'#ffffff'},[
        dict(base,text='Học phí 3 triệu',name='Học phí',x=50,y=50,h=46),
        dict(base,text='Lịch học 15/04',name='Lịch học',x=50,y=380,h=46),
        dict(base,text='TAKI',name='Logo',x=40,y=500,h=36,locked=True)]]]
    data['vals']={}; data['assets']={}
    page.get_by_label('Tệp cần mở').set_input_files({'name':'Mau.taki.json','mimeType':'application/json','buffer':json.dumps(fixture).encode()})
    stage=page.locator('.page-stage').first
    expect(stage).to_contain_text('Học phí')
    layers=stage.locator('g[data-id]');original=layers.count()
    button('Trợ lý thiết kế').click()
    request='Thêm nút “Đăng ký ngay” dưới học phí, gom hai dòng thông tin thành một nhóm và giữ nguyên logo'
    page.get_by_label('Yêu cầu chỉnh sửa').fill(request);button('Gửi tin nhắn').click()
    expect(page.locator('.chat-candidates button')).to_contain_text('Gom 2 lớp')
    expect(layers).to_have_count(original)
    button('Áp dụng thay đổi').click();expect(layers).to_have_count(original+2)
    expect(stage).to_contain_text('Đăng ký ngay');expect(stage).to_contain_text('TAKI')
    button('Đóng').click();button('Hoàn tác').click();expect(layers).to_have_count(original)
    button('Làm lại').click();expect(layers).to_have_count(original+2)
    expect(page.locator('.save-status')).to_contain_text('Đã lưu');page.reload()
    expect(stage).to_contain_text('Đăng ký ngay');expect(layers).to_have_count(original+2)
    button('Xuất thiết kế').click()
    with page.expect_download() as exported: button('Tải ảnh PNG').click()
    png=Image.open(io.BytesIO(Path(exported.value.path()).read_bytes()))
    assert png.format=='PNG' and png.size==(data['t']['w'],data['t']['h'])
    requests=[]
    def provider(route):
        body=route.request.post_data_json
        if body['action']=='status': result={'connected':True,'enabled':True,'pending':False,'email':'test@example.test'}
        elif body['action']=='models': result=[{'id':'fixture','name':'Test'}]
        elif body['action']=='design':
            packet=json.loads(body['data']['prompt']);requests.append(packet)
            fee=next(layer for layer in packet['layers'] if 'Học phí' in layer.get('text',''))
            result=json.dumps({'answer':'Thêm nút bên dưới học phí.','options':[{'actions':[{'kind':'button','label':'Giữ chỗ','afterId':fee['id']}]}]})
        else: raise AssertionError(body['action'])
        route.fulfill(json={'result':result})
    page.route('**/taki-assistant',provider)
    expect(page.get_by_role('dialog',name='Xuất thiết kế')).not_to_be_visible()
    button('Trợ lý thiết kế').click();page.get_by_text('Nguồn xử lý và phạm vi',exact=True).click()
    page.get_by_role('combobox',name='Nguồn xử lý',exact=True).select_option('chat')
    page.get_by_label('Yêu cầu chỉnh sửa').fill('Thêm nút “Giữ chỗ” dưới học phí')
    button('Gửi tin nhắn').click()
    expect(page.locator('.chat-candidates button')).to_contain_text('Thêm nút Giữ chỗ')
    expect(layers).to_have_count(original+2)
    button('Áp dụng thay đổi').click();expect(stage).to_contain_text('Giữ chỗ')
    assert len(requests)==1
    print('PASS online action response creates editable layers after approval (test provider)',flush=True)
    assert not errors,errors
    print('PASS combined button and grouping preview; one-step undo, redo, reopen and real PNG export',flush=True)
    browser.close()
server.shutdown()
