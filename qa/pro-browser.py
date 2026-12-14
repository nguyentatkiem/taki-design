import base64, os, json, threading, http.server, functools
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect

project = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR','qa-output/pro-07'))
out.mkdir(exist_ok=True, parents=True)
errors, external = [], []

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(project/'dist/app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = 'http://127.0.0.1:' + str(server.server_port)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    t = context.new_page()
    t.set_default_timeout(12000)
    t.on('pageerror', lambda e: errors.append(str(e)))
    t.on('request', lambda r: external.append(r.url) if r.url.startswith(('http://','https://')) and not r.url.startswith(url+'/') else None)
    def button(name):
        return t.get_by_role('button', name=name, exact=True)
    rail = t.locator('.tk-rail')
    tools = t.locator('.tk-context')
    panel = t.locator('.tk-panel-body')
    stage = t.locator('.page-wrap.is-active .page-stage')
    rows = panel.locator('.layer-row')
    checks = []
    def passed(label):
        print('PASS',label,flush=True)
        checks.append(label)
    def tab(name):
        rail.get_by_role('button',name=name,exact=True).click()
    def action(name):
        tools.get_by_role('button',name=name,exact=True).click()
    def field(label):
        return t.get_by_label(label, exact=True)

    def png(name):
        button('Xuất ảnh').click()
        with t.expect_download(timeout=35000) as dl:
            button('Tải ảnh PNG').click()
        path=out/(name+'.png')
        dl.value.save_as(path)
        return Image.open(path).convert('RGB')
    def capture(name):
        t.screenshot(path=str(out/(name+'.png')))
    try:
        t.goto(url+'/#/templates')
        button('Mẫu Việt').click()
        expect(t.locator('.tk-card')).to_have_count(316)
        expect(t.locator('.tk-heading')).to_contain_text('316 mẫu')
        t.wait_for_load_state('networkidle')
        capture('mau-viet')
        t.locator('[data-key="vn:ai-sales"] .tk-card-main').click()
        field('Đơn vị').fill('TAKI Education')
        field('Ngày').fill('15/03/2027')
        button('Dùng mẫu này').click()
        expect(stage).to_contain_text('TAKI Education')
        expect(stage).to_contain_text('15/03/2027')
        project_url=t.url
        seen=png('original')
        assert seen.size==(1080,1350)
        passed('Chọn mẫu Việt và thay tên đơn vị, ngày mở lớp')
        tab('Văn bản')
        panel.locator('.tk-item').filter(has_text='AI cho đội').click()
        action('Hiệu ứng chữ')
        expect(panel.locator('.effect-grid button')).to_have_count(10)
        button('Viền chữ').click()
        field('Giá trị Độ dày').fill('42')
        button('Thêm bóng').click()
        field('Giá trị Dịch ngang').fill('15')
        capture('hieu-ung')
        final=png('outline')
        assert ImageChops.difference(seen,final).getbbox() is not None
        t.reload()
        stage.wait_for()
        tab('Văn bản')
        panel.locator('.tk-item').filter(has_text='AI cho đội').click()
        action('Hiệu ứng chữ')
        expect(button('Viền chữ')).to_have_attribute('aria-pressed','true')
        expect(field('Giá trị Dịch ngang')).to_have_value('15')
        assert not ImageChops.difference(png('reopen'),final).getbbox()
        passed('Viền chữ và bóng đổ giữ nguyên sau khi mở lại')
        tab('Đổi cỡ')
        field('Cao (px)').fill('0')
        expect(button('Đổi khổ dự án này')).to_be_disabled()
        panel.locator('button').filter(has_text='Story / Reels').click()
        expect(panel.locator('.resize-preview svg').first).to_have_attribute('viewBox','0 0 1080 1920')
        capture('doi-co')
        button('Tạo bản sao theo khổ mới').click()
        expect(t.locator('.tk-dim')).to_contain_text('1080 × 1920')
        assert t.url!=project_url
        assert png('story').size==(1080,1920)
        tab('Đổi cỡ')
        panel.locator('button').filter(has_text='Ảnh YouTube').click()
        button('Tự dàn trang').click()
        button('Đổi khổ dự án này').click()
        expect(t.locator('.tk-dim')).to_contain_text('1280 × 720')
        button('Hoàn tác').click()
        expect(t.locator('.tk-dim')).to_contain_text('1080 × 1920')
        t.goto(project_url)
        expect(t.locator('.tk-dim')).to_contain_text('1080 × 1350')
        passed('Đổi cỡ bản sao, đổi trực tiếp, hoàn tác, xuất Story và bảo vệ khổ gốc')

        t.goto(url+'/#/home')
        button('Tùy chỉnh').click()
        field('Chiều rộng (px)').fill('600')
        field('Chiều cao (px)').fill('600')
        button('Tạo thiết kế').click()
        stage.wait_for()
        tab('Hình ảnh')
        # Four colour regions let us distinguish a transparent cutout from a white fill.
        fixture=t.evaluate("""()=>{
            const c=document.createElement('canvas');c.width=400;c.height=400;
            const g=c.getContext('2d');
            g.fillStyle='#16b06a';g.fillRect(0,0,400,400);
            g.fillStyle='#e02c52';g.fillRect(80,80,240,240);
            g.fillStyle='#16b06a';g.fillRect(160,160,80,80);
            return c.toDataURL().split(',')[1]
        }""")
        panel.locator('input[type=file]').set_input_files({'name':'mau.png','mimeType':'image/png','buffer':base64.b64decode(fixture)})
        expect(panel).to_contain_text('Đã cập nhật ảnh')
        action('Chỉnh ảnh')
        button('Xóa nền tự động').click()
        apply=button('Áp dụng xóa nền')
        expect(apply).to_be_enabled()
        canvas=t.locator('.cutout-stage canvas')
        def alpha(x,y):
            return canvas.evaluate('(c,p)=>c.getContext("2d").getImageData(p[0],p[1],1,1).data[3]',[x,y])
        assert alpha(30,30)==0 and alpha(200,200)==255
        button('So với ảnh gốc').click()
        assert alpha(30,30)==255
        button('Xem kết quả').click()
        button('Cọ xóa').click()
        canvas.click()
        t.wait_for_timeout(120)
        assert alpha(200,200)==0
        button('Khôi phục').click()
        canvas.click()
        t.wait_for_timeout(120)
        assert alpha(200,200)==255
        button('Lùi nét cọ').click()
        t.get_by_role('dialog').get_by_role('button',name='Đặt lại').click()
        capture('tach-nen')
        apply.click()
        expect(t.get_by_role('dialog')).to_have_count(0)
        after=png('cutout')
        assert after.getpixel((140,140))==(255,255,255)
        assert after.getpixel((300,300))[1]>160
        button('Hoàn tác').click()
        assert png('restored').getpixel((140,140))[0]<50
        button('Làm lại').click()
        tab('Nền trang')
        button('#182745').click()
        dark=png('dark')
        assert dark.getpixel((140,140))==(24,39,69),dark.getpixel((140,140))
        t.reload()
        stage.wait_for()
        assert not ImageChops.difference(png('dark-reopened'),dark).getbbox()
        passed('Xóa nền tự động, giữ màu bên trong vật thể, cọ, hoàn tác và xuất nền trong suốt trên nền tối')
        tab('Các lớp')
        rows.first.click()
        tab('Khung ảnh')
        expect(panel.locator('.fx-frames button')).to_have_count(12)
        button('Khung trái tim').click()
        field('Giá trị Viền khung').fill('6')
        capture('khung')
        expect(button('Khung trái tim')).to_have_attribute('aria-pressed','true')
        expect(panel.locator('.fx-grids button')).to_have_count(6)
        button('Bốn ô vuông').click()
        panel.locator('button').filter(has_text='Chọn ảnh cho khung').click()
        for i in range(4):
            expect(button('Điền vào khung')).to_have_attribute('aria-pressed','true')
            panel.locator('.studio-images button').nth(i).click()
            expect(button('Thay ảnh đã chọn')).to_be_visible()
            if i<3:button('Chọn ô trống tiếp theo →').click()
        tab('Các lớp')
        expect(rows).to_have_count(5)
        expect(stage.locator('image')).to_have_count(5)
        capture('ghep-anh')
        t.reload()
        expect(stage.locator('image')).to_have_count(5)
        assert png('collage').size==(600,600)
        passed('Khung trái tim, chỉnh viền, ghép bốn ảnh đúng bốn ô và mở lại')
        tab('Khung ảnh')
        button('Hai ảnh dọc').click()
        chooser=panel.locator('input[type=file]')
        files=[{'name':str(n)+'.png','mimeType':'image/png','buffer':base64.b64decode(fixture)} for n in range(3)]
        chooser.set_input_files(files)
        expect(panel.get_by_role('alert')).to_contain_text('tối đa 2 ảnh')
        expect(stage.locator('image')).to_have_count(5)
        chooser.set_input_files(files[:2])
        expect(stage.locator('image')).to_have_count(7)
        button('Hoàn tác').click()
        expect(stage.locator('image')).to_have_count(5)
        button('Làm lại').click()
        expect(stage.locator('image')).to_have_count(7)
        passed('Ghép nhiều tệp, từ chối lô quá số ô và hoàn tác toàn bộ trong một bước')
        t.goto(url+'/#/templates?source=vn')
        t.locator('[data-key="vn:ai-sales"] .tk-card-main').click()
        button('Tạo hàng loạt').click()
        t.locator('.batch-workspace input[type=file]').set_input_files(project/'qa/fixtures-batch/08_Lop_AI.csv')
        expect(t.get_by_text('3 bản hợp lệ',exact=True)).to_be_visible()
        with t.expect_download(timeout=30000) as files:
            button('Xuất ZIP').click()
        assert files.value.suggested_filename=='vn-ai-sales-0001-0003.zip'
        files.value.save_as(out/'lop-ai.zip')
        import zipfile
        with zipfile.ZipFile(out/'lop-ai.zip') as bundle:
            assert bundle.testzip() is None
            assert len({bundle.read(n) for n in bundle.namelist()})==3
        passed('Tạo ba ảnh khác nhau bằng CSV cho mẫu lớp AI tiếng Việt')
        assert not errors and not external,(errors,external)
    except Exception:
        capture('error')
        print(errors,external,flush=True)
        raise
    finally:
        (out/'pro.json').write_text(json.dumps(dict(checks=checks,errors=errors,external=external),ensure_ascii=False,indent=2))
        browser.close()
        server.shutdown()
