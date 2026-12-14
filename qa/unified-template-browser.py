"""Verify single-page insertion and an existing project's undo history in the production UI."""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root/'dist/app'))
Thread(target=server.serve_forever,daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1440,'height':950})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_viewport_size({'width':390,'height':844})
        page.goto(base+'#/home')
        entry=page.get_by_role('link',name='Mở kho 957 mẫu',exact=True)
        expect(entry).to_be_in_viewport()
        assert entry.get_attribute('href')=='#/templates'
        entry.click()
        tiles=page.locator('.tk-card')
        expect(tiles).to_have_count(957)
        keys=tiles.evaluate_all('(els)=>els.map(e=>e.dataset.key)')
        assert len(set(keys))==957
        for prefix,count in [('vn',312),('ot',383),('cv',122),('hycanvas',140)]:
            assert sum(key.startswith(prefix+':') for key in keys)==count
        first=tiles.first
        expect(first.locator('img')).to_have_js_property('complete',True)
        assert first.evaluate("el=>getComputedStyle(el).contentVisibility")=='auto'
        tail=tiles.last
        tail.scroll_into_view_if_needed()
        expect(tail.locator('img')).to_have_js_property('complete',True)
        assert tail.locator('img').evaluate('el=>el.naturalWidth')>0
        tail.locator('.tk-card-main').click()
        expect(page.get_by_role('dialog').get_by_role('button',name='Dùng mẫu này')).to_be_enabled()
        page.get_by_role('button',name='Đóng',exact=True).click()
        expect(tail).to_be_in_viewport()
        page.reload()
        expect(tail).to_be_in_viewport()
        page.set_viewport_size({'width':1440,'height':950})
        page.goto(base+'#/templates?source=hycanvas')
        expect(tiles).to_have_count(140)
        page.get_by_role('link',name='Xem toàn bộ 957 mẫu',exact=True).click()
        expect(page.locator('.tk-heading')).to_contain_text('957 mẫu')
        search=page.get_by_role('combobox',name='Tìm kiếm')
        search.fill('Main Street Startup Pitch')
        search.press('Escape')
        card=page.locator('[data-key="hycanvas:startup-pitch-deck"]')
        card.locator('.tk-card-main').click()
        dialog=page.get_by_role('dialog')
        expect(dialog).to_contain_text('HyCanvas')
        dialog.get_by_label('Company',exact=True).fill('TAKI Academy')
        expect(dialog.locator('.tk-preview')).to_contain_text('TAKI Academy')
        dialog.get_by_role('button',name='Dùng mẫu này').click()
        stages=page.locator('.page-stage')
        expect(stages).to_have_count(9)
        project_url=page.url
        originals=stages.evaluate_all("(nodes)=>nodes.map(n=>[n.dataset.pageId,n.textContent])")
        page.locator('.tk-rail').get_by_role('button',name='Chèn mẫu').click()
        panel=page.locator('.tk-panel-body')
        expect(panel).to_contain_text('957 mẫu')
        expect(panel.locator('.tk-insert-grid button')).to_have_count(957)
        panel.get_by_label('Nguồn mẫu để chèn').select_option('hycanvas')
        expect(panel.locator('.tk-insert-grid button')).to_have_count(140)
        expect(panel).to_contain_text('140 mẫu')
        panel.get_by_label('Tìm mẫu',exact=True).fill('Main Street Startup Pitch')
        panel.get_by_title('Main Street Startup Pitch',exact=True).click()
        select=dialog.get_by_label('Chọn trang xem trước')
        select.select_option(label='2')
        expect(select).to_have_value('1')
        expect(dialog.locator('.tk-preview')).to_contain_text('02 / 9')
        dialog.get_by_role('button',name='Chèn vào thiết kế').click()
        expect(stages).to_have_count(10)
        expect(page).to_have_url(project_url)
        after=stages.evaluate_all("(nodes)=>nodes.map(n=>[n.dataset.pageId,n.textContent])")
        assert after[:1]+after[2:]==originals
        assert after[1][0] not in [row[0] for row in originals] and '02 / 9' in after[1][1]
        page.get_by_role('button',name='Hoàn tác',exact=True).click()
        expect(stages).to_have_count(9)
        assert stages.evaluate_all("(nodes)=>nodes.map(n=>[n.dataset.pageId,n.textContent])")==originals
        page.get_by_role('button',name='Làm lại',exact=True).click()
        expect(stages).to_have_count(10)
        expect(page.locator('.save-status')).to_have_text('Đã lưu trên máy')
        page.reload()
        expect(stages).to_have_count(10)
        expect(stages.nth(1)).to_contain_text('02 / 9')
        page.goto(base+'#/hycanvas')
        expect(page.locator('.tk-heading')).to_contain_text('140 mẫu')
        assert not errors,errors
        browser.close()
        print('PASS 957 unified entries, source filter, editable fields, one selected page, original pages intact, undo, redo, persistence, old gallery link')
finally:
    server.shutdown()
