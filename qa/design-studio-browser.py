"""Production UI for offline editing, licensed-account handoff, linked formats and product images."""
import base64, io, os, re, subprocess
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect

root=Path(__file__).resolve().parents[1]
server=subprocess.Popen(['node','scripts/studio-local.cjs'],cwd=root,env={**os.environ,'TAKI_STUDIO_PORT':'0'},stdout=subprocess.PIPE,text=True)
try:
    origin=server.stdout.readline().strip().split()[-1]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1540,'height':960},accept_downloads=True)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_default_timeout(10000)
        btn=lambda n:page.get_by_role('button',name=n,exact=True)
        label=lambda n:page.get_by_label(n,exact=False)
        dialog=page.get_by_role('dialog')
        page.goto(origin+'/#/home')
        btn('Thiết kế từ mô tả').click()
        label('Yêu cầu bằng tiếng Việt').fill('Tạo poster khóa học AI, tiêu đề “AI Business Systems”, thương hiệu TAKI Academy, để trống ngày khai giảng')
        btn('Gợi ý bố cục').click()
        expect(page.locator('.brief-options button')).to_have_count(3)
        expect(page.locator('.brief-options img[src^="blob:"]')).to_have_count(3,timeout=30000)
        page.locator('.brief-options button').nth(1).click()
        btn('Tạo thiết kế từ mô tả').click()
        expect(page.locator('.page-stage').first).to_be_visible()
        btn('Xuất thiết kế').click()
        expect(dialog.get_by_role('alert')).to_contain_text('Ngày khai giảng')
        btn('Đóng').click()
        print('PASS three rendered editable drafts and blank-date warning',flush=True)
        page.goto(origin+'/#/home')
        page.locator('.format-bar button').first.click()
        btn('Tìm lệnh, mẫu và ảnh').click()
        page.get_by_placeholder('Tìm lệnh, mẫu và ảnh tải lên').fill('Thêm tiêu đề')
        page.locator('.cmdk-item').filter(has_text='Thêm tiêu đề').first.click()
        btn('Trợ lý thiết kế').click()
        label('Yêu cầu chỉnh sửa').fill('Đổi chữ thành “Lớp AI mới”')
        btn('Xem thay đổi').click()
        expect(page.get_by_alt_text('Sau chỉnh sửa')).to_be_visible()
        label('Xem trước khi sửa').check()
        expect(page.get_by_alt_text('Trước chỉnh sửa')).to_be_visible()
        btn('Áp dụng thay đổi').click()
        expect(page.locator('.page-stage').first).to_contain_text(re.compile(r'Lớp\s*AI\s*mới'))
        btn('Đóng').click();btn('Hoàn tác').click()
        expect(page.locator('.page-stage').first).not_to_contain_text('Lớp AI mới')
        btn('Làm lại').click()
        page.get_by_label('Công cụ dự án').click()
        btn('Hàng loạt').click();btn('Dán bảng dữ liệu').click()
        label('Nội dung danh sách').fill('TieuDe\nAn\nBình\nChi')
        btn('Ghép cột và xem trước').click()
        dialog.get_by_role('combobox',name='Lớp AI mới',exact=True).select_option(':TieuDe')
        btn('Chạy thử 3 dòng đầu').click()
        expect(page.locator('.batch-trials img')).to_have_count(3)
        btn('Đóng').click()
        print('PASS scoped edit, before/after, undo/redo and three rendered data rows',flush=True)
        btn('Tải lên').click()
        label('Chiến dịch cho ảnh mới').fill('HULAKO')
        img=Image.new('RGB',(180,120),'white')
        draw=ImageDraw.Draw(img);draw.rectangle((50,25,130,100),fill='#bc1c28');draw.rectangle((75,55,90,64),fill='#ffff00')
        data=io.BytesIO();img.save(data,'PNG')
        label('Tệp ảnh tải lên').set_input_files({'name':'Den SW02.png','mimeType':'image/png','buffer':data.getvalue()})
        label('Lọc ảnh theo chiến dịch').select_option('HULAKO')
        btn('Dùng ảnh Den SW02.png').click()
        page.locator('.tk-context').get_by_role('button',name='Chỉnh ảnh').click()
        btn('Studio ảnh sản phẩm').click()
        canvas=dialog.locator('canvas')
        expect(canvas).to_have_attribute('width','180')
        assert canvas.evaluate("c=>Array.from(c.getContext('2d').getImageData(80,60,1,1).data)")[:3]==[255,255,0]
        assert canvas.evaluate("c=>Array.from(c.getContext('2d').getImageData(1,1,1,1).data)")[:3]==[226,238,255]
        label('So với ảnh gốc').check()
        assert canvas.evaluate("c=>Array.from(c.getContext('2d').getImageData(1,1,1,1).data)")[:3]==[255,255,255]
        label('So với ảnh gốc').uncheck()
        requests=[]
        def image_provider(route):
            if route.request.method=='OPTIONS':
                route.fulfill(status=204,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'authorization,content-type'})
                return
            assert route.request.headers['authorization']=='Bearer test-only-key'
            payload=route.request.post_data_json
            assert 'images' not in payload and 'Bàn gỗ' in payload['prompt'] and payload['n']==1
            requests.append(payload)
            route.fulfill(headers={'Access-Control-Allow-Origin':origin},json={'data':[{'b64_json':base64.b64encode(data.getvalue()).decode()}]})
        page.route('https://api.openai.com/v1/images/generations',image_provider)
        label('Mô tả phông nền').fill('Bàn gỗ')
        page.get_by_text('Sinh nền trong TAKI bằng API tính phí',exact=True).click()
        label('API key cho lần mở Studio này').fill('test-only-key')
        label('Ước tính USD mỗi nền (tự nhập)').fill('0.05')
        label('Ngân sách dự kiến cho phiên (USD)').fill('0.01')
        expect(btn('Tạo 1 nền bằng API')).to_be_disabled()
        label('Ngân sách dự kiến cho phiên (USD)').fill('0.05')
        btn('Tạo 1 nền bằng API').click()
        expect(btn('Nền 1')).to_be_visible()
        expect(btn('Tạo 1 nền bằng API')).to_be_disabled()
        assert len(requests)==1

        btn('Áp dụng và lưu vào kho ảnh').click()
        expect(dialog).to_have_count(0)
        btn('Tìm lệnh, mẫu và ảnh').click()
        page.get_by_placeholder('Tìm lệnh, mẫu và ảnh tải lên').fill('studio.png')
        expect(page.locator('.cmdk-item').filter(has_text='Den SW02 - studio.png')).to_have_count(1)
        page.keyboard.press('Escape')
        btn('Tìm lệnh, mẫu và ảnh').click()
        page.get_by_placeholder('Tìm lệnh, mẫu và ảnh tải lên').fill('Đổi kích thước')
        page.locator('.cmdk-item').filter(has_text='Đổi kích thước').first.click()
        btn('Xem và chỉnh từng khổ').click()
        btn('Xem trên điện thoại').click();expect(page.locator('.ai-phone')).to_be_visible()
        label('Khổ xem trước').select_option('story');label('Vị trí X').fill('44')
        expect(page.get_by_alt_text('Bố cục theo khổ')).to_be_visible()
        with page.expect_download(timeout=30000) as dl:btn('Xuất ZIP nhiều khổ').click()
        with ZipFile(dl.value.path()) as z:
            for key,dimensions in [('story',(1080,1920)),('ig-square',(1080,1080))]:
                assert Image.open(io.BytesIO(z.read(key+'/trang-1.png'))).size==dimensions
                assert z.getinfo(key+'/thiet-ke.takidesign').file_size>0
        page.goto(origin+'/#/home')
        page.get_by_role('link',name=re.compile('Tiếp tục sửa')).click()
        expect(page.locator('.page-stage').first).to_contain_text(re.compile(r'Lớp\s*AI\s*mới'))
        assert not errors,errors
        print('PASS preserved product label, campaign upload, global search, linked story/square export and resumed design')
        browser.close()
finally:
    server.terminate();server.wait(timeout=10)
