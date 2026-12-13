"""Read files from the Agent integration run through the production localhost UI."""
import json
import os
import re
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
from PIL import Image

data=json.loads(Path(os.environ['TAKI_QA_RESULT']).read_text())
project_dir=Path(data['out'])
url='http://127.0.0.1:4187'
proc=subprocess.Popen([os.environ['TAKI_LOCALHOST_BIN']],env={**os.environ,'TAKI_AGENT_OUTPUT':str(project_dir)},stdout=subprocess.DEVNULL)
try:
    for step in range(60):
        if proc.poll() is not None:
            raise RuntimeError('Start test with port 4187 free')
        try:
            req=urllib.request.Request(url+'/_taki_agent',headers={'X-TAKI-Client':'editor'})
            info=json.loads(urllib.request.urlopen(req,timeout=2).read())
            assert info['folder']==str(project_dir)
            break
        except OSError:
            time.sleep(.1)
    else:
        raise RuntimeError('Localhost failed to start')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
        page=browser.new_page(viewport={'width':1366,'height':820},accept_downloads=True)
        page.set_default_timeout(20000)
        errors=[];external=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:external.append(r.url) if r.url.startswith(('https:','http:')) and not r.url.startswith(url+'/') else None)
        def btn(n):
            return page.get_by_role('button',name=n,exact=True)
        def settings():
            page.goto(url+'/#/settings')
            page.locator('.agent-settings details summary').click()
            config=json.loads(page.locator('.agent-settings pre').inner_text())
            assert config['mcpServers']['taki-design']['command']==info['command']
            btn('Cập nhật danh sách').click()
        settings()
        page.get_by_title(Path(data['poster']).name,exact=True).click()
        stage=page.locator('.page-stage').first
        expect(stage).to_contain_text('21/01/2027')
        expect(stage).to_contain_text('TAKI Academy')
        btn('Văn bản').click()
        page.locator('.tk-panel-body .tk-item').filter(has_text='AI cho đội Sales 2027').click()
        page.get_by_label('Nội dung',exact=True).fill('Lớp Sales tháng 1')
        expect(stage).to_contain_text(re.compile(r'Lớp\s*Sales\s*tháng\s*1'))
        expect(page.get_by_text('Đã lưu trên máy',exact=True)).to_be_visible()
        page.reload()
        expect(stage).to_contain_text(re.compile(r'Lớp\s*Sales\s*tháng\s*1'))
        btn('Xuất ảnh').click()
        with page.expect_download() as event:
            btn('Tải ảnh PNG').click()
        out=project_dir/'test-poster.png'
        event.value.save_as(out)
        with Image.open(out) as im:
            im.load();assert im.size==(1080,1350)
        settings()
        page.get_by_title(Path(data['magazine']).name,exact=True).click()
        im=stage.locator('image').first
        assert im.evaluate('async el=>(await (await fetch(el.href.baseVal)).blob()).size')>100
        page.goto(url+'/#/home')
        with page.expect_file_chooser() as fc:
            btn('Mở tệp dự án').click()
        fc.value.set_files(data['deck'])
        expect(stage).to_be_visible()
        btn('PowerPoint').click()
        with page.expect_download() as event:
            btn('Tải PowerPoint (.pptx)').click()
        pptx=project_dir/'test-deck.pptx';event.value.save_as(pptx)
        from pptx import Presentation
        assert len(Presentation(pptx).slides)==4
        assert not errors and not external,(errors,external)
        print('PASS config and recent files, reopening, editing, saving, PNG, embedded magazine photo, four-slide PPTX and zero external requests')
        browser.close()
finally:
    proc.terminate();proc.wait(timeout=10)
