"""Exercise the bilingual editor, file round trip and optional on-device API contract."""
import functools
import http.server
import json
import os
import re
import subprocess
import threading
from pathlib import Path
from urllib.parse import quote
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = Path(os.getenv('TAKI_QA_DIR', 'qa-output/translate')).resolve()
out.mkdir(parents=True, exist_ok=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root/'dist/app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'


def fixture(action, path, *extra):
    res = subprocess.check_output(['node', 'qa/translate-fixture.mjs', action, str(path), *map(str, extra)], cwd=root)
    return json.loads(res) if action == 'read' else None


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'), args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, accept_downloads=True)
    page = ctx.new_page()
    page.set_default_timeout(18000)
    issues, external = [], []
    page.on('pageerror', lambda err: issues.append(str(err)))
    ctx.on('request', lambda req: external.append(req.url) if req.url.startswith(('http:', 'https:')) and not req.url.startswith(url) else None)
    def button(name):
        return page.get_by_role('button', name=name, exact=True)
    dlg = page.get_by_role('dialog', name='Dịch thiết kế')
    apply_btn = dlg.get_by_role('button', name=re.compile('^Áp dụng'))
    stage = page.locator('.page-stage').first
    def review():
        button('Văn bản').click()
        button('Dịch thiết kế').click()
        dlg.wait_for()
    def row(source):
        return dlg.locator('.translate-row').filter(has=page.get_by_text(source, exact=True))
    def save(name):
        button('Lưu dự án').click()
        with page.expect_download() as dl:
            button('Tải tệp dự án').click()
        path = out/name
        dl.value.save_as(path)
        return path
    def reopen(path):
        page.goto(url+'#/home')
        with page.expect_file_chooser() as fc:
            button('Mở tệp dự án').click()
        fc.value.set_files(path)
        stage.wait_for()
    try:
        page.goto(url+'#/home')
        actual_api=page.evaluate("""async()=>{try{return await Promise.race([Translator.availability({sourceLanguage:'vi',targetLanguage:'en'}),new Promise(r=>setTimeout(()=>r('no response'),2000))])}catch{return 'unavailable'}}""")
        print('Native language pack in test browser:',actual_api,flush=True)
        if not os.getenv('TAKI_QA_SKIP_SW'):
            button('Cài dùng ngoại tuyến').click()
            expect(button('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
            ctx.set_offline(True)
            page.reload()
        page.goto(url+'#/templates?q='+quote('Lớp AI cho đội bán hàng'))
        page.locator('[data-key="vn:ai-sales"] .tk-card-main').click()
        button('Dùng mẫu này').click()
        stage.wait_for()
        source = save('goc.takidesign')
        review()
        expect(row('LỚP TRỰC TUYẾN').locator('textarea')).to_have_value('ONLINE CLASS')
        apply_btn.click()
        expect(stage).to_contain_text('ONLINE CLASS')
        button('Hoàn tác').click()
        expect(stage).to_contain_text('LỚP TRỰC TUYẾN')
        button('Làm lại').click()
        expect(stage).to_contain_text('ONLINE CLASS')
        review()
        dlg.get_by_label('Hướng dịch').select_option('en')
        expect(row('ONLINE CLASS').locator('textarea')).to_have_value('LỚP TRỰC TUYẾN')
        apply_btn.click()
        expect(stage).to_contain_text('LỚP TRỰC TUYẾN')
        print('PASS both directions on TAKI AI Sales template, single undo and redo',flush=True)

        testfile=out/'bien-va-bang.takidesign'
        fixture('create',source,testfile)
        reopen(testfile)
        review()
        dlg.get_by_label('Phạm vi').select_option('page')
        input_field=row('Khai giảng  {{date}}').locator('textarea')
        expect(input_field).to_have_value('Classes start  {{date}}')
        input_field.fill('Class opens tomorrow')
        expect(apply_btn).to_be_disabled()
        input_field.fill('Class opens {{date}}')
        custom='Dòng mới ZZX {{code}}'
        dlg.get_by_label('Hiển thị').select_option('missing')
        edit=row(custom).locator('textarea')
        edit.fill('Registration is now open to all participants in every location {{code}}')
        expect(edit).to_be_focused()
        dlg.get_by_label('Hiển thị').select_option('overflow')
        expect(row(custom).locator('small')).to_be_visible()
        row(custom).locator('textarea').fill('Join {{code}}')
        dlg.get_by_label('Hiển thị').select_option('all')
        apply_btn.click()
        expect(stage).to_contain_text('Class opens 21/12/2026')
        page.reload()
        expect(stage).to_contain_text('Class opens 21/12/2026')
        translated=save('ban-dich.takidesign')
        before,after=fixture('read',testfile),fixture('read',translated)
        assert after['table']['cells']==[['New product','Quarterly plan'],['Fresh roast','-12.50']]
        assert after['dynamic']['takiPattern']=='Class opens {{date}}'
        assert after['rich']['text']=='Reserve your place in class' and after['rich']['takiPattern']=='{{q_title}}'
        assert after['rich']['runs'][0]==dict(start=0,end=len(after['rich']['text']),fontWeight=700,color='#1144ff')
        for key,el in before.items():
            for attr in ['x','y','w','h','rotation','fontSize','fontFamily','assetId']:
                assert el.get(attr)==after[key].get(attr),(key,attr)
        assert before['locked']==after['locked'] and before['p2']==after['p2']
        reopen(translated)
        expect(stage).to_contain_text('Class opens 21/12/2026')
        print('PASS variables, numeric cells, rich text, locked layers, page scope, overflow, manual edit and file round trip',flush=True)
        # Test the optional browser API boundary apart from the real offline dictionary.
        page.evaluate("""()=>{window.engineCalls=[];window.released=0;Object.defineProperty(window,'Translator',{configurable:true,value:{
          availability:async()=>'downloadable',
          create:async options=>{window.pair=[options.sourceLanguage,options.targetLanguage];return {
            translate:async s=>{window.engineCalls.push(s);return s==='Dòng mới ZZX'?'Novel copy ZZX':s},
            destroy:()=>{window.released++}}}}})}""")
        reopen(testfile)
        review()
        button('Tải gói ngôn ngữ và dịch').click()
        dlg.get_by_label('Hiển thị').select_option('missing')
        dlg.get_by_label('Hiển thị').select_option('all')
        apply_btn.click()
        assert fixture('read',save('nguon-trinh-duyet.takidesign'))['custom']['text']=='Novel copy ZZX {{code}}'
        assert page.evaluate('window.pair')==['vi','en'] and page.evaluate('window.released')==1
        assert 'Dòng mới ZZX' in page.evaluate('window.engineCalls')
        assert not any('{{' in arg for arg in page.evaluate('window.engineCalls'))
        assert not issues and not external, (issues,external)
        print('PASS optional provider contract, data segregation, no external app requests and no browser errors',flush=True)
    finally:
        browser.close()
        server.shutdown()
