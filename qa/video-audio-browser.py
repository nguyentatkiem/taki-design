"""Check local project portability and decode the video and audio produced by the editor."""
import functools
import hashlib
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
    browser = pw.chromium.launch(executable_path=os.getenv('PLAYWRIGHT_CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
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
        reopen(Path(os.getenv('TAKI_QA_LEGACY_PROJECT',out/'portable.takidesign')))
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
        # Replace the project song and place two distinguishable recordings on scene two.
        def sine(name, hz):
            path = out/(name+'.wav')
            data = 0.4*np.sin(2*np.pi*hz*np.arange(3*rate)/rate)
            with wave.open(str(path), 'wb') as wav:
                wav.setparams((1,2,rate,len(data),'NONE',''))
                wav.writeframes((data*32767).astype('<i2').tobytes())
            return path

        def upload_audio(button, name, hz):
            with page.expect_file_chooser() as chooser:
                btn(button).click()
            chooser.value.set_files(sine(name,hz))
            expect(page.locator('.track-name')).to_have_text(name)

        def spectrum(pcm, t, hz):
            # Integrate a known test tone, including when its amplitude is below another track.
            block = pcm[int(t*rate):int((t+0.12)*rate)]
            return 2*abs(np.sum(block*np.exp(-2j*np.pi*hz*np.arange(len(block))/rate)))/len(block)

        upload_audio('Thay tệp','Nen',330)
        page.get_by_role('slider',name='Âm lượng nhạc').fill('25')
        btn('Chọn cảnh 2').click()
        btn('Âm thanh theo cảnh').click()
        upload_audio('Thêm tệp vào cảnh','Loi doc',700)
        seconds('Vào ở giây thứ',0.4)
        seconds('Kết thúc (giây)',1.2)
        page.get_by_role('slider',name='Âm lượng rãnh').fill('60')
        upload_audio('Thêm tệp vào cảnh','Am hieu',1200)
        seconds('Vào ở giây thứ',0.8)
        seconds('Kết thúc (giây)',0.6)
        page.get_by_role('slider',name='Âm lượng rãnh').fill('30')
        btn('Tắt tiếng rãnh').click()
        export(out/'scene-muted.mp4',current=True)
        muted=inspect(out/'scene-muted.mp4',2)
        assert spectrum(muted,1,700)>0.08 and spectrum(muted,1,1200)<0.005
        btn('Tắt tiếng rãnh').click()
        # Capture a real MediaRecorder take from Chromium's virtual microphone.
        btn('Chọn cảnh 3').click()
        btn('Thu giọng bằng micro').click()
        expect(btn('Dừng và lưu bản thu')).to_be_visible()
        page.wait_for_timeout(1100)
        btn('Dừng và lưu bản thu').click()
        expect(page.locator('.track-name')).to_have_text('Lời đọc cảnh 3')
        btn('Thu giọng bằng micro').click()
        btn('Hủy bản thu').click()
        expect(page.locator('.scene-audio-list button')).to_have_count(1)
        save(out/'multi.takidesign')
        envelope=(out/'multi.takidesign').read_bytes()
        header_length=int.from_bytes(envelope[7:11],'little')
        header=json.loads(envelope[11:11+header_length])
        assert len(header['media'])==4 and all(m['size']>1024 for m in header['media'])
        # Start with an empty database; cached browser blobs cannot satisfy this import.
        ctx.close()
        ctx,page=session()
        if not os.getenv('TAKI_QA_SKIP_SW'):
            btn('Cài dùng ngoại tuyến').click()
            expect(btn('✓ Đã cài ngoại tuyến')).to_be_visible(timeout=240000)
            ctx.set_offline(True)
            page.reload()
        reopen(out/'multi.takidesign')
        btn('Dòng thời gian').click()
        btn('Cảnh 2, rãnh 2 · Am hieu').click()
        expect(page.get_by_role('slider',name='Âm lượng rãnh')).to_have_value('30')
        expect(page.get_by_label('Vào ở giây thứ')).to_have_value('0.8')
        export(out/'scene-mix.mp4',current=True)
        mix=inspect(out/'scene-mix.mp4',2)
        levels=[tuple(round(float(spectrum(mix,t,hz)),3) for hz in (330,700,1200)) for t in (0.12,0.55,1.0,1.75)]
        assert all(a>0.035 for a,_,_ in levels), levels
        assert levels[0][1]<0.005 and levels[0][2]<0.005 and levels[1][1]>0.08 and levels[1][2]<0.005, levels
        _,v,fx=levels[2]
        assert 1.75<v/fx<2.25 and levels[3][1]<0.005 and levels[3][2]<0.005, levels
        export(out/'all-tracks.mp4')
        all_audio=inspect(out/'all-tracks.mp4',5.5)
        assert spectrum(all_audio,0.7,700)<0.005 and spectrum(all_audio,2.5,700)>0.08
        assert spectrum(all_audio,2.5,1200)>0.04 and spectrum(all_audio,4.9,1200)<0.005
        # Observe real Web Audio output during presentation, before full-screen stops.
        page.evaluate("""() => {
            const connect = AudioNode.prototype.connect;
            AudioNode.prototype.connect = function(...args) {
                if (args[0] === this.context.destination) {
                    if (!window.mixAnalyser || window.mixAnalyser.context !== this.context) {
                        window.mixAnalyser = this.context.createAnalyser();
                        window.mixAnalyser.fftSize = 4096;
                        window.mixAnalyser.smoothingTimeConstant = 0;
                    }
                    connect.call(this,window.mixAnalyser);
                }
                return connect.apply(this,args);
            };
        }""")
        btn('Phát từ cảnh đang chọn').click()
        page.wait_for_function("""() => {
            const a=window.mixAnalyser;if(!a)return false;
            const data=new Float32Array(a.frequencyBinCount);a.getFloatFrequencyData(data);
            return [330,700,1200].every(hz=>data[Math.round(hz*a.fftSize/a.context.sampleRate)]>-45)
        }""",timeout=4000)
        page.keyboard.press('Escape')
        print('PASS independently decoded scene tracks, mute, trim, offset and 2:1 gain ratio, microphone, portable reopen and presentation',levels,flush=True)
        save(out/'reopened-multi.takidesign')
        other=ctx.new_page()
        other.goto(page.url)
        other.get_by_role('button',name='Tạo bản sao từ lần đã lưu').click()
        other.locator('.page-stage').first.wait_for()
        other.get_by_role('button',name='Lưu dự án',exact=True).click()
        with other.expect_download() as duplicate:
            other.get_by_role('button',name='Tải tệp dự án').click()
        duplicate.value.save_as(out/'duplicate.takidesign')
        other.close()

        def media_hashes(path):
            data=path.read_bytes()
            end=11+int.from_bytes(data[7:11],'little')
            header=json.loads(data[11:end])
            pos=end+header['update']
            hashes={}
            for item in header['media']:
                hashes[item['id']]=hashlib.sha256(data[pos:pos+item['size']]).hexdigest()
                pos+=item['size']
            assert pos==len(data)
            return hashes

        original=media_hashes(out/'reopened-multi.takidesign')
        duplicate_media=media_hashes(out/'duplicate.takidesign')
        assert len(original)==4 and sorted(original.values())==sorted(duplicate_media.values())
        assert original.keys().isdisjoint(duplicate_media)
        # The takes move with their scene. A hidden scene contributes neither time nor audio.
        moved = page.locator('.page-wrap').nth(1)
        moved.get_by_title('Đưa lên',exact=True).click()
        expect(btn('Cảnh 1, rãnh 2 · Am hieu')).to_be_visible()
        export(out/'reordered.mp4')
        reordered=inspect(out/'reordered.mp4',5.5)
        assert spectrum(reordered,1,1200)>0.04 and spectrum(reordered,2.5,1200)<0.005
        page.locator('.page-wrap').first.get_by_title('Ẩn khi trình chiếu và xuất',exact=True).click()
        export(out/'hidden.mp4')
        hidden=inspect(out/'hidden.mp4',3.5)
        assert spectrum(hidden,1,1200)<0.005 and spectrum(hidden,1,700)<0.005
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
