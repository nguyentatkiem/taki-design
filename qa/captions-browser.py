"""Check subtitle editing, portable files, presenting and decoded frames from the real editor."""
import functools
import http.server
import json
import os
from pathlib import Path
import subprocess
import threading

import numpy as np
from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1]
out = Path(os.getenv('TAKI_QA_DIR','qa-output/captions')).resolve()
out.mkdir(parents=True,exist_ok=True)
source = out/'three.takidesign'
subprocess.run(['node','qa/video-scenes.mjs',source],cwd=root,check=True)
srt = """1
00:00:00,350 --> 00:00:01,250
Hỏi đúng nhu cầu
Chốt lịch hẹn

2
00:00:01,750 --> 00:00:02,600
Đội Sales &amp; AI

3
00:00:02,250 --> 00:00:03,450
Tiếng Việt có dấu

4
00:00:04,500 --> 00:00:05,400
Đăng ký hôm nay
"""
(out/'tieng-viet.srt').write_bytes(srt.replace('\n','\r\n').encode('utf-16'))
(out/'scene.vtt').write_text('WEBVTT\n\nNOTE bản thử\n\nid-a\n00:00.100 --> 00:00.950 align:center\n<i>Lời đọc của Kiểm</i>\n')
(out/'invalid.srt').write_text('1\n00:09:87,000 --> 00:09:56,000\nLỗi')
(out/'outside.srt').write_text('1\n00:01:00,000 --> 00:01:02,000\nNgoài video')

class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version='HTTP/1.1'
    def log_message(self,*args):
        pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'dist/app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'

def frames(file, times):
    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',file]))['streams'][0]
    expected=180 if file.stem in ('baseline','subtitles') else 60
    assert int(info['nb_frames'])==expected, info
    select='+'.join(f'eq(n\\,{round(t*30)})' for t in times)
    raw=subprocess.check_output(['ffmpeg','-v','error','-threads','1','-i',file,'-vf',f'select={select},scale=288:360',
        '-fps_mode','passthrough','-pix_fmt','rgb24','-f','rawvideo','-'])
    return np.frombuffer(raw,np.uint8).reshape(len(times),360,288,3).astype(np.int16)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    errors, external=[],[]
    def start():
        ctx=browser.new_context(viewport={'width':1440,'height':960},accept_downloads=True)
        p=ctx.new_page()
        ctx.on('request',lambda r: external.append(r.url) if r.url.startswith(('http:','https:')) and not r.url.startswith(url) else None)
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.set_default_timeout(16000)
        p.goto(url+'#/home')
        return ctx,p
    ctx,page=start()
    def btn(label):
        return page.get_by_role('button',name=label,exact=True)
    def open_project(path):
        page.goto(url+'#/home')
        with page.expect_file_chooser() as fc:
            btn('Mở tệp dự án').click()
        fc.value.set_files(path)
        page.locator('.page-stage').first.wait_for()
    def upload(name):
        with page.expect_file_chooser() as fc:
            btn('Nhập SRT hoặc VTT').click()
        fc.value.set_files(out/name)
    def save(label,name):
        with page.expect_download(timeout=90000) as d:
            btn(label).click()
        d.value.save_as(out/name)
        return out/name
    def movie(name, current=False, burn=True):
        btn('Xuất ảnh').click()
        btn('Xuất MP4 hoặc GIF').click()
        if current:
            page.get_by_label('Trang xuất').select_option('current')
        if not burn:
            page.get_by_label('In phụ đề lên video').uncheck()
        return save('Tải MP4',name)
    try:
        open_project(source)
        btn('Phụ đề').click()
        upload('tieng-viet.srt')
        expect(page.get_by_role('dialog')).to_contain_text('4 câu')
        btn('Áp dụng phụ đề').click()
        expect(page.get_by_label('Nội dung phụ đề')).to_have_value('Hỏi đúng nhu cầu\nChốt lịch hẹn')
        assert save('Tải SRT','all.srt').read_text()==srt
        btn('Dòng thời gian').click()
        btn('Phụ đề cảnh 2').click()
        page.get_by_label('Phạm vi tệp phụ đề').select_option('scene')
        sidecar=save('Tải VTT','scene2.vtt').read_text()
        assert '00:00:00.000 --> 00:00:00.600\nĐội Sales &amp; AI' in sidecar
        assert '00:00:00.250 --> 00:00:01.450\nTiếng Việt có dấu' in sidecar
        upload('invalid.srt')
        expect(page.get_by_role('alert')).to_contain_text('không hợp lệ')
        upload('outside.srt')
        expect(btn('Áp dụng phụ đề')).to_be_disabled()
        btn('Đóng').click()
        upload('scene.vtt')
        expect(page.get_by_role('dialog')).to_contain_text('thay phụ đề')
        btn('Đóng').click()
        assert save('Tải VTT','preserved.vtt').read_text()==sidecar
        upload('scene.vtt')
        btn('Áp dụng phụ đề').click()
        expect(page.get_by_label('Nội dung phụ đề')).to_have_value('Lời đọc của Kiểm')
        btn('Hoàn tác').click()
        assert save('Tải VTT','undone.vtt').read_text()==sidecar
        # Validate a manual addition and deletion without changing the reference timeline.
        page.get_by_label('Câu đang sửa').select_option('new')
        page.get_by_label('Vào (giây)').fill('1.5')
        page.get_by_label('Ra (giây)').fill('3.5')
        page.get_by_label('Nội dung phụ đề').fill('Câu mới')
        btn('Thêm câu').click()
        expect(page.get_by_role('alert')).to_contain_text('2 giây')
        page.get_by_label('Ra (giây)').fill('1.999')
        btn('Thêm câu').click()
        expect(page.get_by_label('Câu đang sửa').locator('option:checked')).to_contain_text('Câu mới')
        page.get_by_label('Nội dung phụ đề').fill('Đã sửa')
        btn('Lưu câu').click()
        assert 'Đã sửa' in save('Tải SRT','edit.srt').read_text()
        btn('Xóa câu').click()
        btn('Lưu dự án').click()
        portable=save('Tải tệp dự án','subtitles.takidesign')
        ctx.close()
        ctx,page=start()
        if not os.getenv('TAKI_QA_SKIP_SW'):
            btn('Cài dùng ngoại tuyến').click()
            expect(btn('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
            ctx.set_offline(True)
            page.reload()
        open_project(portable)
        btn('Dòng thời gian').click()
        btn('Phụ đề cảnh 2').click()
        assert save('Tải SRT','reopened.srt').read_text()==srt
        # On a still slide the animation clock can stop; timed subtitles still advance.
        btn('Phát từ cảnh đang chọn').click()
        overlay=page.locator('.present-captions')
        expect(overlay).to_have_attribute('aria-label','Đội Sales & AI\nTiếng Việt có dấu',timeout=2500)
        expect(overlay).to_have_attribute('aria-label','Tiếng Việt có dấu',timeout=1200)
        page.keyboard.press('Escape')
        movie('baseline.mp4',burn=False)
        movie('subtitles.mp4')
        movie('current.mp4',current=True)
        movie('current-plain.mp4',current=True,burn=False)
        times=[0.1,0.7,1.5,1.9,2.1,2.4,3.1,3.8,4.9,5.8]
        baseline,with_text=frames(out/'baseline.mp4',times),frames(out/'subtitles.mp4',times)
        diff=np.max(abs(baseline-with_text),axis=3)
        changed=(diff[:,263:341,:]>35).sum(axis=(1,2))
        for n,visible in zip(changed,[False,True,False,True,True,True,True,False,True,False]):
            assert (n>300) if visible else (n<65), changed
        # A two-line overlap begins/ends at the same local time in a single-scene export.
        single=frames(out/'current.mp4',[0.1,0.4,1.1,1.8])
        single_plain=frames(out/'current-plain.mp4',[0.1,0.4,1.1,1.8])
        def glyphs(frame,plain):
            # Only count bright strokes added by captions. Single-scene export skips the incoming transition.
            region=frame[286:334,20:268,:]
            background=plain[286:334,20:268,:]
            return (region.min(axis=2)>210) & ((region-background).max(axis=2)>60)
        for i,j in enumerate([4,5,6,7]):
            a,b=glyphs(single[i],single_plain[i]),glyphs(with_text[j],baseline[j])
            if i<3:
                assert a.sum()>120 and b.sum()>120,(i,a.sum(),b.sum())
            else:
                assert a.sum()<30 and b.sum()<30,(i,a.sum(),b.sum())
            assert np.count_nonzero(a!=b)<95,(i,np.count_nonzero(a!=b))
        print('PASS exported 180 full / 60 excerpt frames; subtitle pixels by time:',changed.tolist(),flush=True)
        page.locator('.page-wrap').nth(1).get_by_title('Đưa lên',exact=True).click()
        reordered=save('Tải VTT','reordered.vtt').read_text()
        assert '00:00:00.250 --> 00:00:01.450\nTiếng Việt có dấu' in reordered
        page.locator('.page-wrap').first.get_by_title('Ẩn khi trình chiếu và xuất',exact=True).click()
        hidden=save('Tải SRT','hidden.srt').read_text()
        assert 'Tiếng Việt có dấu' not in hidden and '00:00:00,350 --> 00:00:01,250' in hidden
        open_project(portable)
        btn('Dòng thời gian').click()
        for i in range(1,4):
            btn(f'Chọn cảnh {i}').click()
            field=page.get_by_label('Thời lượng cảnh (giây)')
            field.fill('0.515')
            field.press('Enter')
        fractional=movie('fractional.mp4')
        actual=int(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames',
            '-of','default=noprint_wrappers=1:nokey=1',fractional]))
        assert actual==47,actual  # 1.545 seconds at 30 fps, quantized once across all scenes.
        if legacy:=os.getenv('TAKI_QA_LEGACY_PROJECT'):
            open_project(Path(legacy))
            btn('Phụ đề').click()
            expect(page.get_by_label('Nội dung phụ đề')).to_have_value('')
            btn('Dòng thời gian').click()
            expect(page.get_by_role('button',name='Cảnh 2, rãnh 2 · Am hieu',exact=True)).to_be_visible()
        assert not errors and not external,(errors,external)
        print('PASS UTF-16 SRT, WebVTT, import preview, undo, manual edits, rebasing, overlap, project round trip and presentation',flush=True)
    finally:
        browser.close()
        server.shutdown()
