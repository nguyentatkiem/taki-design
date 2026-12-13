import base64, os, json, threading, http.server, functools
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright, expect

project = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR','qa-output/eight'))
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

    t.on('console',lambda m: print(m.text[:300],flush=True) if m.type=='error' else None)
    t.goto(url+'/#/templates')
    if os.environ.get('TAKI_CHECK_OFFLINE','1')=='1':
        button('Cài dùng ngoại tuyến').click()
        expect(button('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=180000)
        context.set_offline(True)
        t.reload()
        t.wait_for_selector('.tk-card-main')
    t.locator('[data-key="ot:magazine-gloss-portrait"] .tk-card-main').click()
    button('Dùng mẫu này').click()
    t.wait_for_selector('.page-stage')
    button('Hình ảnh').click()
    t.locator('.tk-panel-body .tk-item').first.click()
    t.locator('.tk-context').get_by_role('button',name='Chỉnh ảnh').click()
    button('Xóa nền tự động').click()
    button('AI ngoại tuyến').click()
    t.wait_for_selector('[aria-label="Ngưỡng chủ thể"], .cutout-body [role=alert]',timeout=90000)
    print(t.locator('.cutout-side').inner_text(),errors,external,flush=True)
    t.screenshot(path=str(out/'ai.png'))
    expect(button('AI ngoại tuyến')).to_have_attribute('aria-pressed','true')
    values=t.locator('.cutout-stage canvas').evaluate("""c=>{let a=c.getContext('2d').getImageData(0,0,c.width,c.height).data,n=0,d=0;for(let i=3;i<a.length;i+=4){if(a[i]<8)n++;if(a[i]>247)d++}return [4*n/a.length,4*d/a.length]}""")
    assert all(v>.05 for v in values),values
    button('Áp dụng xóa nền').click()
    expect(t.get_by_role('dialog')).to_have_count(0,timeout=25000)
    t.reload()
    t.wait_for_selector('.page-stage')
    t.screenshot(path=str(out/'saved.png'))
    assert not errors and not external,(errors,external)
    print('PASS AI',values,flush=True)
    browser.close()
