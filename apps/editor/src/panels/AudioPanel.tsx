import { useEffect, useRef, useState } from 'react';
import type { Soundtrack } from '../doc/types';
import { useEditor } from '../editor/Editor';
import { startDrag, useDoc } from '../editor/hooks';
import { SecondsField } from '../ui/SecondsField';
import { musicWindow } from '../io/soundtrack';
import { formatTime, mediaUrl } from '../io/media';
import { importSoundtrack, pickFiles } from '../io/upload';
import { Icon } from '../ui/icons';
import { Section, Slider } from './controls';
import { TONES, renderTone } from '../tools/tones';

// The design's soundtrack: one song or voice over under every page. It plays
// in Present and is mixed into MP4 exports, under the sound of any video clips.
export default function AudioPanel() {
  const editor = useEditor();
  const track = useDoc((s) => s.meta.soundtrack ?? null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const choose = async () => {
    const [f] = await pickFiles('audio/*,.mp3,.m4a,.wav,.ogg,.flac');
    if (f) await importSoundtrack(editor, f);
  };

  return (
    <>
      {track ? (
        <TrackCard key={track.mediaId} track={track} onReplace={choose} />
      ) : (
        <div
          className={`dropzone ${over ? 'is-over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={async (e) => {
            e.preventDefault();
            setOver(false);
            const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('audio/') || /\.(mp3|m4a|wav|ogg|flac|aac|opus)$/i.test(x.name));
            if (f) await importSoundtrack(editor, f);
          }}
        >
          <div style={{ fontWeight: 600, margin: '8px 0 2px' }}>Thêm nhạc hoặc lời thuyết minh</div>
          <div className="hint" style={{ marginBottom: 12 }}>
            Kéo tệp MP3, M4A, WAV, OGG hoặc FLAC vào đây. Âm thanh sẽ phát cùng các cảnh khi trình chiếu và xuất MP4.
          </div>
          <button className="btn btn-ink" onClick={choose}>
            <Icon name="music" /> Chọn tệp âm thanh
          </button>
        </div>
      )}
      <Section title="Nhạc có sẵn">
        <p className="hint" style={{ margin: '0 0 10px' }}>
          Chọn một bản nhạc để tạo ngay trên máy.
        </p>
        <div className="tones">
          {TONES.map((t) => (
            <button
              key={t.id}
              className={`tone ${busy === t.id ? 'is-busy' : ''} ${track?.name === t.name ? 'is-on' : ''}`}
              disabled={!!busy}
              onClick={async () => {
                setBusy(t.id);
                try {
                  const blob = await renderTone(t);
                  await importSoundtrack(editor, new File([blob], `${t.name}.wav`, { type: 'audio/wav' }));
                } finally {
                  setBusy(null);
                }
              }}
            >
              <ToneMark id={t.id} />
              <span>
                <b>{t.name}</b>
                <i>{busy === t.id ? 'Đang tạo nhạc…' : t.note}</i>
              </span>
            </button>
          ))}
        </div>
      </Section>
      <Section title="Phối âm">
        <p className="hint" style={{ margin: 0 }}>
          Nhạc chạy xuyên các cảnh và được phối cùng tiếng của clip. Tắt phát lặp khi thêm lời thuyết minh.
        </p>
      </Section>
    </>
  );
}

function TrackCard({ track, onReplace }: { track: Soundtrack; onReplace: () => void }) {
  const editor = useEditor();
  const [playing, setPlaying] = useState(false);
  const [head, setHead] = useState<number | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const wave = useRef<HTMLDivElement>(null);
  const set = (p: Partial<Soundtrack>) => editor.doc.setMeta({ soundtrack: { ...track, ...p } });

  const region = musicWindow(track);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    if (!preview) return;
    let live = true;
    let frame = 0;
    const a = new Audio();
    audio.current = a;
    const tick = () => {
      if (!live) return;
      if (a.ended || a.currentTime >= region.end) { setPreview(false); return; }
      setHead(a.currentTime);
      frame = requestAnimationFrame(tick);
    };
    void mediaUrl(track.mediaId).then(async url => {
      if (!live) return;
      if (!url) throw Error();
      a.src = url;
      a.currentTime = region.start;
      await a.play();
      if (live) { setPlaying(true); tick(); }
    }).catch(() => { if (live) { setPreview(false); editor.toast('Không mở được tệp âm thanh.'); } });
    return () => {
      live = false;
      cancelAnimationFrame(frame);
      a.pause();
      a.removeAttribute('src');
      a.load();
      audio.current = null;
      setPlaying(false);
      setHead(null);
    };
  }, [preview, track.mediaId, region.start, region.end, editor]);
  useEffect(() => { if (audio.current) audio.current.volume = track.volume; }, [preview, track.volume, region.start, region.end]);

  const onTrim = (e: React.PointerEvent) => {
    e.preventDefault();
    const r = wave.current!.getBoundingClientRect();
    const at = (x: number) => Math.max(0, Math.min(Math.max(0, region.end - 0.1), ((x - r.left) / r.width) * track.duration));
    let t = at(e.clientX);
    set({ trimStart: Math.min(round(t), Math.max(0,region.end-0.1)) });
    startDrag(
      e,
      (ev) => {
        t = at(ev.clientX);
        set({ trimStart: Math.min(round(t), Math.max(0,region.end-0.1)) });
      },
      () => {
        if (audio.current && playing) audio.current.currentTime = t;
      },
      0,
    );
  };

  const n = track.peaks.length;
  const cut = (track.trimStart / track.duration) * 100;
  return (
    <div className="track">
      <div className="track-head">
        <button className="track-play" onClick={() => setPreview(v => !v)} title={playing ? 'Dừng nghe thử' : 'Nghe thử đoạn đã chọn'}>
          <Icon name={playing ? 'pause' : 'play'} />
        </button>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="track-name" title={track.name}>
            {track.name}
          </div>
          <div className="hint" style={{ margin: 0 }}>
            {formatTime(region.start)} – {formatTime(region.end)} / {formatTime(track.duration)}
          </div>
        </div>
      </div>
      <div className="track-wave" ref={wave} onPointerDown={onTrim} title="Kéo để chọn điểm bắt đầu">
        <svg viewBox={`0 0 ${n} 100`} preserveAspectRatio="none" aria-hidden="true">
          {track.peaks.map((p, i) => {
            const h = Math.max(4, p * 96);
            return <rect key={i} x={i + 0.18} y={50 - h / 2} width={0.64} height={h} rx={0.3} className={(i / n) * 100 < cut || (i/n)*track.duration >= region.end ? 'is-cut' : ''} />;
          })}
        </svg>
        <span className="track-cut" style={{ left: `${cut}%` }} /><span className="track-cut" style={{ left: `${region.end/track.duration*100}%` }} />
        {head !== null ? <span className="track-head-line" style={{ left: `${(head / track.duration) * 100}%` }} /> : null}
      </div>
      <div className="audio-bounds">
        <SecondsField label="Bắt đầu (giây)" value={region.start} min={0} max={Math.max(0,region.end-0.1)} onChange={trimStart => set({trimStart})}/>
        <SecondsField label="Kết thúc (giây)" value={region.end} min={Math.min(track.duration,region.start+0.1)} max={track.duration} onChange={trimEnd => set({trimEnd})}/>
      </div>
      <div className="row-between"><span className="label">Phát lặp đoạn đã chọn</span>
        <button className={`switch ${track.loop !== false ? 'is-on' : ''}`} aria-label="Phát lặp đoạn đã chọn" aria-pressed={track.loop !== false} onClick={() => set({loop:track.loop === false})}/>
      </div>
      <div className="label" style={{ marginTop: 14 }}>
        Âm lượng
      </div>
      <Slider label="Âm lượng nhạc" value={Math.round(track.volume * 100)} min={0} max={100} unit="%" onChange={(v) => set({ volume: v / 100 })} />
      <div className="row-between" style={{ margin: '4px 0 14px' }}>
        <span className="label" style={{ margin: 0 }}>
          Nhỏ dần ở cuối
        </span>
        <button className={`switch ${track.fadeOut ? 'is-on' : ''}`} onClick={() => set({ fadeOut: !track.fadeOut })} aria-pressed={track.fadeOut} aria-label="Nhỏ dần ở cuối" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button className="btn btn-outline" onClick={onReplace}>
          <Icon name="upload" /> Thay tệp
        </button>
        <button
          className="btn btn-outline"
          onClick={() => {
            audio.current?.pause();
            editor.doc.setMeta({ soundtrack: null });
          }}
        >
          <Icon name="trash" /> Gỡ nhạc
        </button>
      </div>
    </div>
  );
}

const round = (n: number) => Math.round(n * 10) / 10;

// A small drawn sign for each tone, in the pixel hand of the icons.
function ToneMark({ id }: { id: string }) {
  const bars: Record<string, number[]> = {
    lantern: [3, 5, 7, 8, 7, 5, 3, 2],
    tram: [2, 6, 3, 7, 2, 6, 3, 7],
    kettle: [7, 2, 4, 2, 7, 2, 4, 2],
    skerry: [8, 1, 1, 5, 1, 1, 3, 1],
  };
  return (
    <svg className="tone-mark" viewBox="0 0 16 10" aria-hidden="true">
      {(bars[id] ?? []).map((h, i) => (
        <rect key={i} x={i * 2} y={10 - h} width={1.4} height={h} />
      ))}
    </svg>
  );
}
