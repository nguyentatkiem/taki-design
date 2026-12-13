import base64, os, json, threading, http.server, functools
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect

project = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR','qa-output/slides-08'))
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

    import zipfile
    from pptx import Presentation
    from xml.etree import ElementTree as ET
    panel=t.locator('.tk-panel-body')
    stage=t.locator('.page-wrap.is-active .page-stage')
    def tab(name):
        t.locator('.tk-rail').get_by_role('button',name=name,exact=True).click()
    def capture(name):
        t.screenshot(path=str(out/(name+'.png')))
    def save(name):
        with t.expect_download(timeout=90000) as dl:
            button('Tải PowerPoint (.pptx)').click()
        path=out/name
        dl.value.save_as(path)
        with zipfile.ZipFile(path) as z:
            assert z.testzip() is None
            for file in z.namelist():
                if file.endswith(('.rels','.xml')):ET.fromstring(z.read(file))
        return Presentation(path)
    try:
        t.goto(url+'/#/home')
        t.wait_for_load_state('networkidle')
        capture('home')
        t.locator('.collection-links').get_by_role('link',name='Trình chiếu',exact=True).click()
        expect(t.locator('.tk-heading')).to_contain_text('10 mẫu')
        t.locator('[data-key="vn:viet-deck-1"] .tk-card-main').click()
        t.get_by_label('Đơn vị',exact=True).fill('TAKI Education')
        button('Dùng mẫu này').click()
        expect(t.locator('.page-stage')).to_have_count(3)
        expect(stage).to_contain_text('Kế hoạch quý')
        tab('Đồ họa')
        icons=panel.locator('.graphic-grid button').count()
        assert icons>=80
        t.get_by_label('Tìm đồ họa').fill('trai tim')
        panel.get_by_role('button',name='Trái tim',exact=True).click()
        t.get_by_label('Màu biểu tượng').fill('#e63747')
        button('Nhãn dán').click()
        expect(panel.locator('.graphic-grid button')).to_have_count(19)
        panel.locator('.graphic-grid button').first.click()
        expect(stage.locator('image')).to_have_count(2)
        button('Minh họa').click()
        expect(panel.locator('.graphic-grid button')).to_have_count(70)
        capture('graphics')
        t.locator('.tk-context').get_by_role('button',name='Xóa',exact=True).click()
        tab('Các lớp')
        panel.locator('.layer-row').first.click()
        t.locator('.tk-context').get_by_role('button',name='Xóa',exact=True).click()
        print('PASS graphics',icons,'icons, 70 art, 19 stickers',flush=True)
        tab('Văn bản')
        panel.locator('.tk-item').filter(has_text='Kế hoạch quý').click()
        tab('Chuyển động')
        button('Chuyển trang · Trượt').click()
        button('Áp dụng chuyển trang cho tất cả').click()
        button('Chuyển động · Bay lên').click()
        t.get_by_label('Giá trị Thời lượng',exact=True).fill('1.2')
        capture('motion')
        button('Xem trình chiếu').click()
        expect(t.locator('.present-stage.pt-slide')).to_be_visible()
        t.keyboard.press('ArrowRight')
        expect(t.locator('.present-controls .count')).to_have_text('2 / 3')
        expect(t.locator('.present-stage')).to_contain_text('Chốt ba kết quả')
        t.keyboard.press('Escape')
        expect(t.locator('.present')).to_have_count(0)
        t.reload()
        stage.wait_for()
        tab('Văn bản')
        panel.locator('.tk-item').filter(has_text='Kế hoạch quý').click()
        tab('Chuyển động')
        expect(button('Chuyển động · Bay lên')).to_have_attribute('aria-pressed','true')
        expect(t.get_by_label('Giá trị Thời lượng',exact=True)).to_have_value('1.2')
        print('PASS transitions, animation, navigation and persistence',flush=True)
        button('PowerPoint').click()
        capture('pptx')
        presentation=save('Ke_hoach_quy.pptx')
        assert len(presentation.slides)==3
        assert abs(presentation.slide_width/presentation.slide_height-16/9)<.001
        first=presentation.slides[0]
        assert '<p:push dir="l"' in first._element.xml
        texts=[s for s in first.shapes if s.has_text_frame and s.text.strip()]
        assert any(s.text=='TAKI Education' for s in texts),[s.text for s in texts]
        assert any(s.shape_type==13 for s in first.shapes)
        assert any(s.shape_type==1 for s in first.shapes)
        title=next(s for s in texts if 'Kế hoạch quý' in s.text)
        title.text='Kế hoạch quý II'
        presentation.save(str(out/'edited.pptx'))
        assert any(s.has_text_frame and s.text=='Kế hoạch quý II' for s in Presentation(out/'edited.pptx').slides[0].shapes)
        button('PowerPoint').click()
        t.get_by_label('Trang xuất',exact=True).select_option('current')
        assert len(save('single.pptx').slides)==1
        t.locator('.page-wrap').last.get_by_title('Ẩn khi trình chiếu và xuất').click()
        button('PowerPoint').click()
        assert len(save('hidden.pptx').slides)==2
        assert not errors and not external,(errors,external)
        print('PASS editable PPTX, one/all visible, hidden pages, native shapes, image and edited Vietnamese title',flush=True)
        (out/'slides.json').write_text(json.dumps(dict(slides=3,nativeTextBoxesOnCover=len(texts),icons=icons,editedFileReopened=True,external=external,errors=errors),indent=2))
    except Exception:
        print(errors,external,t.locator('[role=alert]').all_text_contents(),flush=True)
        capture('error')
        raise
    finally:
        browser.close()
        server.shutdown()
