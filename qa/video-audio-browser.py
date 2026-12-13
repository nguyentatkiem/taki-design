"""Check local project portability and decode the video and audio produced by the editor."""
import functools
import http.server
import json
import os
import subprocess
import threading
import wave
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]
out = Path(os.getenv('TAKI_QA_DIR', 'qa-output/video')).resolve()
out.mkdir(parents=True, exist_ok=True)
demo = out / 'TAKI_AI_Sales_Ba_Canh'
project = out / 'scene-source.takidesign'
subprocess.run(['node', 'qa/video-scenes.mjs', project], cwd=root, check=True)
rate = 48000
tone = np.concatenate([0.5*np.sin(2*np.pi*hz*np.arange(rate)/rate) for hz in (220,440,880,660)])
with wave.open(str(out/'test.wav'), 'wb') as wav:
    wav.setparams((1,2,rate,len(tone),'NONE',''))
    wav.writeframes((tone*32767).astype('<i2').tobytes())


class Quiet(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *args):
        pass


def ff(*args):
    return subprocess.check_output(['ffmpeg','-v','error','-threads','1',*map(str,args)])


def inspect(path, seconds, has_sound=True):
    raw = subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',path])
    streams = {s['codec_type']:s for s in json.loads(raw)['streams']}
    video = streams['video']
    assert abs(float(video['duration'])-seconds) < 0.04, video
    assert int(video['nb_frames']) == round(seconds*30), video
    assert ('audio' in streams) == has_sound, streams.keys()
    if has_sound:
        audio = streams['audio']
        assert abs(float(audio['duration'])-seconds) < 0.055, audio
        print(path.name, video['codec_name'], audio['codec_name'], video['width'],video['height'],video['duration'], audio['duration'],flush=True)
        return np.frombuffer(ff('-i',path,'-vn','-ac','1','-ar',rate,'-f','f32le','-'),dtype='<f4')


def check_freq(pcm, start, hz):
    section = pcm[int(rate*start):int(rate*(start+0.2))]
    measured = np.argmax(np.abs(np.fft.rfft(section*np.hanning(len(section)))))*rate/len(section)
    assert abs(hz-measured)<8, (start,hz,measured)


def rms(pcm, start):
    section = pcm[int(rate*start):int(rate*(start+0.08))]
    return np.sqrt(np.mean(section**2))


server = http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root/'dist/app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    errors, external = [], []
    def session():
        ctx = browser.new_context(viewport={'width':1440,'height':960},accept_downloads=True)
        p = ctx.new_page()
        ctx.on('request',lambda r: external.append(r.url) if r.url.startswith(('http:', 'https:')) and not r.url.startswith(url) else None)
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.set_default_timeout(22000)
        p.goto(url+'#/home')
        return ctx,p
    ctx,page = session()
    def btn(label):
        return page.get_by_role('button',name=label,exact=True)
    def reopen(path):
        page.goto(url+'#/home')
        with page.expect_file_chooser() as fc:
            btn('Mở tệp dự án').click()
        fc.value.set_files(path)
        page.locator('.page-stage').first.wait_for()
    def save(path):
        btn('Lưu dự án').click()
        with page.expect_download() as d:
            btn('Tải tệp dự án').click()
        d.value.save_as(path)
    def export(path, current=False, silent=False):
        btn('Xuất ảnh').click()
        btn('Xuất MP4 hoặc GIF').click()
        if current:
            page.get_by_label('Trang xuất').select_option('current')
        if silent:
            page.get_by_label('Xuất kèm âm thanh').uncheck()
        with page.expect_download(timeout=120000) as d:
            btn('Tải MP4').click()
            page.wait_for_function("!document.querySelector('[role=dialog]') || !!document.querySelector('[role=alert]')",timeout=105000)
            alert=page.get_by_role('alert')
            if alert.count():
                raise ValueError(alert.inner_text())
        d.value.save_as(path)
    def seconds(label,value):
        field = page.get_by_label(label,exact=True)
        field.fill(str(value))
        field.press('Enter')
        expect(field).to_have_value(str(value))
    try:
        reopen(project)
        btn('Dòng thời gian').click()
        seconds('Thời lượng cảnh (giây)',1.5)
        btn('Chọn cảnh 2').click()
        seconds('Thời lượng cảnh (giây)',2)
        btn('Âm thanh').click()
        with page.expect_file_chooser() as fc:
            btn('Chọn tệp âm thanh').click()
        fc.value.set_files(out/'test.wav')
        seconds('Bắt đầu (giây)',1)
        seconds('Kết thúc (giây)',3)
        page.get_by_role('slider',name='Âm lượng nhạc').fill('60')
        btn('Nghe thử đoạn đã chọn').click()
        expect(btn('Dừng nghe thử')).to_be_visible()
        btn('Dừng nghe thử').click()
        save(out/'portable.takidesign')
        ctx.close()
        ctx,page = session()
        if not os.getenv('TAKI_QA_SKIP_SW'):
            btn('Cài dùng ngoại tuyến').click()
            expect(btn('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
            ctx.set_offline(True)
            page.reload()
        reopen(out/'portable.takidesign')
        btn('Âm thanh').click()
        expect(page.get_by_label('Bắt đầu (giây)')).to_have_value('1')
        expect(page.get_by_label('Kết thúc (giây)')).to_have_value('3')
        expect(page.get_by_role('slider',name='Âm lượng nhạc')).to_have_value('60')
        btn('Dòng thời gian').click()
        btn('Chọn cảnh 2').click()
        btn('Phát từ cảnh đang chọn').click()
        expect(page.locator('.present .count')).to_have_text('2 / 3')
        expect(page.locator('.present .count')).to_have_text('3 / 3',timeout=5500)
        page.keyboard.press('Escape')
        export(out/'full.mp4')
        audio = inspect(out/'full.mp4',5.5)
        for t,hz in [(0.25,440),(1.25,880),(2.25,440),(3.25,880),(4.25,440)]:
            check_freq(audio,t,hz)
        assert 0 < rms(audio,5.35) < rms(audio,2.3)*0.2
        colors = []
        for t in [0.5,2.3,4.5]:
            color = ff('-ss',t,'-i',out/'full.mp4','-vframes','1','-vf','crop=16:16:0:0,scale=1:1','-pix_fmt','rgb24','-f','rawvideo','-')
            colors.append(tuple(color))
        assert all(max(abs(x-y) for x,y in zip(c,e))<12 for c,e in zip(colors,[(18,28,67),(13,66,61),(66,29,64)])), colors
        print('PASS three scene backgrounds, loop selection and fade',colors,flush=True)
        btn('Chọn cảnh 2').click()
        export(out/'excerpt.mp4',current=True)
        audio = inspect(out/'excerpt.mp4',2)
        check_freq(audio,0.2,880)
        check_freq(audio,0.8,440)
        btn('Phát lặp đoạn đã chọn').click()
        export(out/'voice.mp4')
        voice = inspect(out/'voice.mp4',5.5)
        assert rms(voice,0.3)>0.04 and rms(voice,3.3)<0.0001
        export(out/'silent.mp4',silent=True)
        inspect(out/'silent.mp4',5.5,False)
        page.locator('.tone').filter(has_text='Lantern').click()
        expect(page.locator('.track-name')).to_have_text('Lantern')
        save(demo.with_suffix('.takidesign'))
        export(demo.with_suffix('.mp4'))
        demo_audio=inspect(demo.with_suffix('.mp4'),5.5)
        assert rms(demo_audio,1)>0.005
        btn('Xuất ảnh').click()
        btn('Xuất MP4 hoặc GIF').click()
        page.get_by_label('Định dạng chuyển động').select_option('gif')
        with page.expect_download() as gif:
            btn('Tải GIF').click()
        gif.value.save_as(out/'scenes.gif')
        from PIL import Image
        with Image.open(out/'scenes.gif') as image:
            duration = 0
            for frame in range(image.n_frames):
                image.seek(frame)
                duration += image.info['duration']
            assert duration == 5500, duration
        # Missing imported media must be reported, even when video encoding works.
        page.evaluate("""() => new Promise((resolve,reject) => {
            const req = indexedDB.open('taki-design');
            req.onsuccess = () => {
                const db = req.result;
                const tx = db.transaction('media','readwrite');
                tx.objectStore('media').clear();
                tx.oncomplete = () => {db.close(); resolve(true)};
                tx.onerror = () => reject(tx.error);
            };
        })""")
        btn('Xuất ảnh').click()
        btn('Xuất MP4 hoặc GIF').click()
        btn('Tải MP4').click()
        expect(page.get_by_role('alert')).to_contain_text('Thiếu tệp nhạc')
        assert not errors and not external, (errors,external)
        print('PASS clean profile, project with embedded audio, present from scene 2, export current, narration, silent export, offline music demo',flush=True)
    finally:
        browser.close()
        server.shutdown()
