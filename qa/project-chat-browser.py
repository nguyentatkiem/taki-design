"""Run the project chat, visual critique, references and selective campaign export against the built app."""
import base64, io, json, os, re, tempfile, threading, zipfile
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from openpyxl import Workbook
from PIL import Image
from playwright.sync_api import sync_playwright, expect
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root/'dist/app'))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}/'
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp); browser=pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1480,'height':960},accept_downloads=True)
    page.set_default_timeout(18000);errors=[];calls=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    def mock(route):
        req=route.request.post_data_json;action=req['action']
        if action=='status':result=dict(enabled=True,connected=True,pending=False,email='qa@example.test')
        elif action=='models':result=[dict(id='vision-fixture',name='Vision test')]
        elif action=='design':
            d=req['data'];q=json.loads(d['prompt']);calls.append(d)
            if 'outputs' in q:result=json.dumps({'variants':[dict(id=o['id'],layout='band' if i%2 else 'column',focus=45,titleScale=98) for i,o in enumerate(q['outputs'])]})
            else:
                el=next(el for el in q['layers'] if el['type']=='text')
                result=json.dumps(dict(answer='Vùng cần xem là '+el['name'],focus=el['id'],options=[dict(title='Tăng cỡ',changes=[dict(id=el['id'],fontSize=el['fontSize']+5)]),dict(title='Dời sang trái',changes=[dict(id=el['id'],x=max(0,el['x']-10))])]))
        else:raise AssertionError(action)
        route.fulfill(json={'result':result})
    page.route('**/taki-assistant',mock)
    button=lambda name:page.get_by_role('button',name=name,exact=True)
    combo=lambda name:page.get_by_role('combobox',name=name,exact=True)
    label=lambda name:page.get_by_label(name,exact=True)
    chat=page.get_by_role('dialog',name='Trợ lý thiết kế')
    page.goto(origin+'#/home');button('Tuyển sinh').click();button('Tạo bộ chiến dịch').click();button('Mở bản sao · Poster Facebook').click()
    stage=page.locator('.page-stage').first;expect(stage).to_be_visible();source=page.url
    button('Trợ lý thiết kế').click();button('Góp ý trên điện thoại').click()
    options=chat.locator('.chat-candidates button');expect(options).to_have_count(2)
    options.nth(1).click();chat.get_by_role('button',name=re.compile('Chỉ vị trí')).click()
    expect(chat.locator('.chat-figure i')).to_be_visible()
    label('Lý do duyệt (tùy chọn)').fill('Giá dễ đọc trên story')
    button('Áp dụng thay đổi').click();expect(button('Xem lại bản duyệt 2')).to_be_visible()
    chat.get_by_text(re.compile('Mẫu chuẩn đã duyệt')).first.click()
    check=chat.locator('.chat-references input[type=checkbox]').first;check.check();expect(check).to_be_checked()
    page.reload();button('Trợ lý thiết kế').click();expect(button('Xem lại bản duyệt 2')).to_be_visible()
    label('Yêu cầu chỉnh sửa').fill('Vì sao tôi đã duyệt?');button('Gửi tin nhắn').click()
    expect(chat.get_by_text(re.compile('Lý do bạn ghi: Giá dễ đọc'))).to_be_visible()
    label('Yêu cầu chỉnh sửa').fill('Dùng phương án hôm qua cho story');button('Gửi tin nhắn').click()
    expect(chat.get_by_text(re.compile('Không tìm thấy bản có thời điểm duyệt ngày'))).to_be_visible()
    assert page.url==source
    tomorrow=page.evaluate('() => {const d=new Date(); d.setDate(d.getDate()+1); return d.toISOString()}')
    page.clock.set_fixed_time(tomorrow)
    label('Yêu cầu chỉnh sửa').fill('Dùng phương án hôm qua cho story');button('Gửi tin nhắn').click()
    expect(chat.get_by_text(re.compile('Bản duyệt ngày'))).to_be_visible();assert page.url==source
    button('Dùng phương án cho story').click()
    expect(page.locator('.tk-dim')).to_contain_text('1080 × 1920')
    story=page.url;assert story!=source
    button('Trợ lý thiết kế').click();expect(chat.locator('.chat-turns article')).to_have_count(0)
    button('Theo mẫu đã duyệt').click();expect(chat.locator('.chat-candidates button').first).to_contain_text('Theo ')
    button('Đóng').click();page.goto(source);button('Trợ lý thiết kế').click()
    expect(chat.get_by_role('link',name='Mở thiết kế đã tạo')).to_have_attribute('href',story.split(origin)[-1])
    print('PASS restored approved second option across reload; independent story with isolated chat and transferable approved reference',flush=True)
    chat.get_by_text('Nguồn xử lý và phạm vi',exact=True).click()
    combo('Nguồn xử lý').select_option('chat')
    label('Gửi ảnh trang hiện tại cho ChatGPT').check();button('Góp ý trên điện thoại').click()
    expect(chat.get_by_text(re.compile('Vùng cần xem là')).last).to_be_visible()
    image=Image.open(io.BytesIO(base64.b64decode(calls[-1]['image'].split(',')[1])))
    assert image.format=='JPEG' and image.width>300 and image.height>300
    assert json.loads(calls[-1]['prompt'])['history']
    label('Gửi ảnh trang hiện tại cho ChatGPT').uncheck()
    label('Yêu cầu chỉnh sửa').fill('Mô tả bố cục hiện tại');button('Gửi tin nhắn').click()
    expect(chat.get_by_text('Mô tả bố cục hiện tại',exact=True)).to_be_visible()
    assert 'image' not in calls[-1]
    print('PASS visual request contains rendered JPEG and project context; text-only request excludes the image (test provider)',flush=True)
    label('Yêu cầu chỉnh sửa').fill('Dùng HULAKO SW02, một poster, hai story và một ảnh bìa');button('Gửi tin nhắn').click()
    campaign=page.get_by_role('dialog',name='Bộ chiến dịch')
    sheet=Workbook();sheet.active.append(['Tên sản phẩm','SKU','Giá bán','Thương hiệu'])
    sheet.active.append(['Khác','SW020','100','Khác']);sheet.active.append(['Đèn SUNWAVE','SW02','899.000 ₫','HULAKO'])
    path=folder/'gia.xlsx';sheet.save(path)
    campaign.get_by_text('Bảng giá Excel hoặc CSV',exact=True).click()
    with page.expect_file_chooser() as chooser:campaign.get_by_role('button',name=re.compile('Chọn tệp CSV hoặc Excel')).click()
    chooser.value.set_files(path);expect(combo('Dòng sản phẩm')).to_have_value('1')
    photo=folder/'hulako.png';Image.new('RGB',(300,260),'#d45816').save(photo)
    label('Ảnh cho chiến dịch').set_input_files(photo)
    button('Dựng các bản để duyệt').click()
    expect(campaign.locator('.v4-variants article img')).to_have_count(4,timeout=30000)
    expect(button('Xuất các bản đã duyệt')).to_be_disabled()
    label('Duyệt Story 2').check()
    with page.expect_download(timeout=65000) as event:button('Xuất các bản đã duyệt').click()
    with zipfile.ZipFile(event.value.path()) as z:
        assert 'story-2/01.png' in z.namelist() and all(p.startswith('story-2/') for p in z.namelist())
        assert Image.open(io.BytesIO(z.read('story-2/01.png'))).size==(1080,1920)
    campaign.get_by_role('button',name='Đóng',exact=True).click()
    page.reload();button('Trợ lý thiết kế').click();button('Mở chiến dịch đã tạo').click()
    expect(label('Duyệt Story 2')).to_be_checked()
    button('Mở bản sao · Story 2').click()
    expect(stage).to_contain_text('SW02');expect(stage).to_contain_text(re.compile(r'899.000\s*₫'))
    assert not errors,errors
    print('PASS authoritative Excel row, real product image, four requested outputs, separate story approval and selective ZIP after reopening')
    browser.close()
server.shutdown()
