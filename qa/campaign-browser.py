"""Exercise the 0.9 workflow offline and decode the resulting MP4, GIF and social images."""
import functools
import http.server
import io
import json
import os
import re
import subprocess
import threading
import zipfile
from pathlib import Path

from PIL import Image
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(os.environ.get('TAKI_QA_DIR', 'qa-output/campaign'))
out.mkdir(parents=True, exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root/'dist/app')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('PLAYWRIGHT_CHROMIUM_EXECUTABLE'))
    ctx = browser.new_context(viewport={'width':1440, 'height':900}, accept_downloads=True)
    page = ctx.new_page()
    errors, external = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: external.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
    page.set_default_timeout(25000)
    def button(name):
        return page.get_by_role('button', name=name, exact=True)
    def save(label, name):
        with page.expect_download(timeout=160000) as file:
            button(label).click()
        file.value.save_as(out/name)
    try:
        page.goto(url+'#/home')
        button('Cài dùng ngoại tuyến').click()
        expect(button('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
        ctx.set_offline(True)
        page.reload()
        button('Thiết kế từ mô tả').click()
        page.get_by_label('Yêu cầu bằng tiếng Việt').fill('Tạo bài vuông cho khóa học AI, tiêu đề “AI cho đội Sales”, thương hiệu TAKI Academy, ngày 20/12, taki.vn')
        button('Gợi ý bố cục').click()
        expect(page.locator('.brief-options button')).to_have_count(3)
        expect(page.locator('.brief-options button').first).to_contain_text('Chân dung giảng viên')
        expect(page.get_by_label('Khổ thiết kế')).to_have_value('square')
        expect(page.get_by_label('Thương hiệu', exact=True)).to_have_value('TAKI Academy')
        page.screenshot(path=str(out/'brief.png'))
        button('Tạo thiết kế từ mô tả').click()
        stage=page.locator('.page-stage').first
        for value in ['AI cho đội Sales','TAKI Academy','20/12','taki.vn']:
            expect(stage).to_contain_text(re.compile(r'\s*'.join(map(re.escape,value.split()))))
        expect(page.locator('.tk-dim')).to_contain_text('1080 × 1080')
        print('PASS offline prompt, semantic selection, Vietnamese title, brand, date and square dimensions',flush=True)
        button('Thương hiệu').click()
        shapes=stage.locator('[fill]')
        before=shapes.evaluate_all('nodes=>nodes.map(n=>n.getAttribute("fill"))')
        button('Áp dụng màu toàn thiết kế').click()
        after=shapes.evaluate_all('nodes=>nodes.map(n=>n.getAttribute("fill"))')
        assert before!=after
        button('Hoàn tác').click()
        assert before==shapes.evaluate_all('nodes=>nodes.map(n=>n.getAttribute("fill"))')
        button('Áp dụng màu toàn thiết kế').click()
        button('Thêm công cụ').click()
        button('Đổi cỡ').click()
        button('Tự căn bố cục và chữ').click()
        save('Xuất ZIP nhiều khổ','social.zip')
        with zipfile.ZipFile(out/'social.zip') as archive:
            assert archive.testzip() is None
            for fmt,size in [('ig-square',(1080,1080)),('story',(1080,1920))]:
                assert Image.open(io.BytesIO(archive.read(fmt+'/trang-1.png'))).size==size
                assert archive.read(fmt+'/thiet-ke.takidesign').startswith(b'TAVLA')
        print('PASS palette, undo and two editable resized projects with matching PNG dimensions',flush=True)
        button('Văn bản').click()
        page.locator('.tk-panel-body .tk-item').filter(has_text='AI cho đội Sales').first.click()
        button('Chuyển động').click()
        button('Chuyển động · Bay lên').click()
        for fmt in ['gif','mp4']:
            button('Xuất thiết kế').click()
            button('Xuất MP4 hoặc GIF').click()
            page.get_by_label('Định dạng chuyển động').select_option(fmt)
            save('Tải '+fmt.upper(),'campaign.'+fmt)
            print('PASS downloaded '+fmt,flush=True)
        with Image.open(out/'campaign.gif') as gif:
            assert gif.size==(720,720) and gif.n_frames>1
            gif.seek(0)
            start=gif.convert('RGB').tobytes()
            gif.seek(gif.n_frames-1)
            assert start!=gif.convert('RGB').tobytes()
        details=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(out/'campaign.mp4')]))
        video=next(s for s in details['streams'] if s['codec_type']=='video')
        assert video['width']==720 and video['height']==720 and int(video['nb_frames'])>=150
        subprocess.run(['ffmpeg','-v','error','-i',str(out/'campaign.mp4'),'-f','null','-'],check=True)
        page.reload()
        expect(stage).to_contain_text(re.compile(r'AI\s*cho\s*đội\s*Sales'))
        assert not external and not errors,(external,errors)
        (out/'result.json').write_text(json.dumps(dict(codec=video['codec_name'],frames=int(video['nb_frames']),size=[720,720],offline=True,errors=errors),indent=2))
        print('PASS decoded animated GIF and full MP4, offline reopen',video['codec_name'],flush=True)
    except BaseException:
        print(errors,external,page.get_by_role('alert').all_text_contents(),flush=True)
        page.screenshot(path=str(out/'error.png'))
        raise
    finally:
        browser.close()
        server.shutdown()
