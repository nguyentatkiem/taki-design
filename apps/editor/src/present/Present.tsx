import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { useDoc, useFontsVersion, useUI } from '../editor/hooks';
import { PageView } from '../render/PageView';
import { RenderContext, type RenderEnv } from '../render/RenderContext';
import {motionDuration,transitionAt,transitionMs} from '../render/motion';
import { Icon } from '../ui/icons';
import { CaptionOverlay } from './CaptionOverlay';
import { presentChannel } from './Presenter';
import { getMedia } from '../io/media';
import { playMusic, playSceneTrack, sceneSeconds, sceneStart } from '../io/soundtrack';
import { safeLink } from '../render/safe';

export function Present() {
  const editor = useEditor();
  const allPages = useDoc((s) => s.pageOrder);
  const hiddenMap = useDoc((s) => s.pages);
  const order = allPages.filter((id) => !hiddenMap[id]?.hidden);
  const pages = useDoc((s) => s.pages);
  const elements = useDoc((s) => s.elements);
  const meta = useDoc((s) => s.meta);
  const start = useUI((s) => s.presentStart);
  const fontsVersion = useFontsVersion();
  const [index, setIndex] = useState(Math.max(0, Math.min(order.length - 1, start)));
  const [time, setTime] = useState(0);
  const [cursor, setCursor] = useState(true);
  const [auto, setAuto] = useState(() => editor.state.presentAuto);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const root = useRef<HTMLDivElement>(null);
  const page = pages[order[index]];
  const pageStarted = useMemo(() => performance.now(), [page?.id]);

  const exit = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    editor.ui.set({ presenting: false, presentAuto: false });
  };
  const go = (d: number) => setIndex((i) => Math.max(0, Math.min(order.length - 1, i + d)));

  // Presenter view in another window steers this one, and follows it.
  useEffect(() => {
    const ch = presentChannel(editor.s.meta.id);
    ch.onmessage = (e) => {
      if (typeof e.data?.go === 'number') setIndex(e.data.go);
      if (e.data?.hello) ch.postMessage({ index });
    };
    return () => ch.close();
  }, [editor, index]);
  useEffect(() => {
    const ch = presentChannel(editor.s.meta.id);
    ch.postMessage({ index });
    ch.close();
  }, [editor, index]);

  const track = meta.soundtrack;
  const sound = useRef<AudioContext | null>(null);
  const buffers = useRef(new Map<string, Promise<AudioBuffer>>());
  useEffect(() => () => {
    buffers.current.clear();
    if (sound.current) void sound.current.close();
    sound.current = null;
  }, []);

  useEffect(() => {
    if (!page) return;
    const length = sceneSeconds(page.duration);
    const voices = (page.audioTracks ?? []).filter(layer => !layer.muted && layer.volume > 0 && layer.offset < length);
    const music = track && !track.muted && track.volume > 0 ? track : null;
    const activeMedia = new Set([...voices.map(v => v.mediaId), music?.mediaId]);
    for (const id of buffers.current.keys()) if (!activeMedia.has(id)) buffers.current.delete(id);
    if (!music && !voices.length) return;
    const ctx = sound.current ??= new AudioContext();
    const began = pageStarted;
    const ready = ctx.resume();
    let live = true;
    const sources: AudioBufferSourceNode[] = [];
    async function schedule(id: string, name: string, start: (buffer: AudioBuffer, elapsed: number) => AudioBufferSourceNode | null) {
      try {
        let pending = buffers.current.get(id);
        if (!pending) {
          pending = getMedia(id).then(async blob => {
            if (!blob) throw Error();
            return ctx.decodeAudioData(await blob.arrayBuffer());
          });
          buffers.current.set(id, pending);
        }
        const [buffer] = await Promise.all([pending, ready]);
        if (live) {
          const source = start(buffer, (performance.now() - began) / 1000);
          if (source) sources.push(source);
        }
      } catch { if (live) editor.toast(`Không phát được “${name}”. Hãy kiểm tra tệp âm thanh.`); }
    }
    if (music) {
      const offset = sceneStart(editor.s, page.id), end = sceneStart(editor.s);
      void schedule(music.mediaId, music.name, (buffer, elapsed) => playMusic(ctx, buffer, music, offset + elapsed, end, end - offset));
    }
    for (const voice of voices)
      void schedule(voice.mediaId, voice.name, (buffer, elapsed) => playSceneTrack(ctx, buffer, voice, elapsed, length));
    return () => { live = false; for (const source of sources) source.stop(); };
  }, [editor, track, page, pageStarted]);

  useEffect(() => {
    root.current?.requestFullscreen?.().catch(() => {});
    const onFs = () => !document.fullscreenElement && editor.ui.set({ presenting: false, presentAuto: false });
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener('resize', onResize);
    };
  }, [editor]);

  // Animation clock: restarts on every page.
  useLayoutEffect(() => { setTime(0); }, [page?.id]);
  useEffect(() => {
    if (!page) return;
    const len=Math.max(motionDuration(page.elementIds.map(id=>elements[id])),transitionMs[page.transition]);
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const t = performance.now() - t0;
      setTime(t);
      if (t < len + 50) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    let timer = 0;
    if (auto) timer = window.setTimeout(() => (index < order.length - 1 ? go(1) : setAuto(false)), sceneSeconds(page.duration) * 1000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, auto]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') exit();
      if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(e.key)) go(1);
      if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) go(-1);
      if (e.key === 'Home') setIndex(0);
      if (e.key === 'End') setIndex(order.length - 1);
      if (e.key.toLowerCase() === 'a') setAuto((a) => !a);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.length]);

  useEffect(() => {
    let t = 0;
    const onMove = () => {
      setCursor(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setCursor(false), 1800);
    };
    window.addEventListener('pointermove', onMove);
    onMove();
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const env: RenderEnv = useMemo(
    () => ({ assetUrl: (id) => editor.doc.assetUrl(id), assetSize: () => undefined, fontsVersion, mode: 'present', time, idPrefix: 'present-' }),
    [editor, fontsVersion, time],
  );
  if (!page) return <div className="present"><button className="tk-primary" onClick={exit}>Không có trang hiện · Thoát</button></div>;
  const transition=transitionAt(index===0||window.matchMedia('(prefers-reduced-motion: reduce)').matches?'none':page.transition,time);
  const scale = Math.min(size.w / meta.width, size.h / meta.height);

  const onClick = (e: React.MouseEvent) => {
    // Links on elements open; anything else advances.
    const id = (e.target as globalThis.Element).closest?.('[data-id]')?.getAttribute('data-id');
    const link = id ? safeLink(elements[id]?.link) : null;
    if (link) {
      window.open(link, '_blank', 'noopener');
      return;
    }
    go(e.clientX < size.w * 0.25 ? -1 : 1);
  };

  return (
    <div ref={root} className={`present ${cursor ? 'show-cursor' : ''}`} onClick={onClick}>
      <div key={index} className="present-stage" style={{ width: meta.width * scale, height: meta.height * scale,overflow:'hidden',position:'relative' }}>
        <div style={{height:'100%',position:'relative',opacity:transition.alpha,
        transform:`translateX(${transition.x*100}%) scale(${transition.sx},${transition.sy})`,
        clipPath:transition.radius<1?`circle(${transition.radius*Math.hypot(meta.width,meta.height)*scale/2}px at center)`:undefined }}>
        <RenderContext.Provider value={env}>
          <PageView page={page} elements={elements} width={meta.width} height={meta.height} displayWidth={meta.width * scale} displayHeight={meta.height * scale} />
        </RenderContext.Provider>
        </div>
        {!!page.captions?.length && <CaptionOverlay cues={page.captions} started={pageStarted}
          duration={sceneSeconds(page.duration)*1000} width={Math.max(1,Math.round(meta.width*scale))}
          height={Math.max(1,Math.round(meta.height*scale))}/>}
      </div>
      <div className="present-controls" onClick={(e) => e.stopPropagation()}>
        <button onClick={() => go(-1)} aria-label="Trang trình chiếu trước" title="Quay lại">
          <Icon name="chevron-left" />
        </button>
        <span className="count">
          {index + 1} / {order.length}
        </span>
        <button onClick={() => go(1)} aria-label="Trang trình chiếu sau" title="Tiếp theo">
          <Icon name="chevron-right" />
        </button>
        <button onClick={() => setAuto((a) => !a)} title="Tự phát (A)" aria-pressed={auto} style={{ background: auto ? 'rgba(255,255,255,.18)' : undefined }}>
          <Icon name="play" />
        </button>
        <button onClick={exit} title="Thoát (Esc)" aria-label="Thoát trình chiếu">
          <Icon name="close" />
        </button>
      </div>
      {page.notes && cursor ? (
        <div
          style={{ position: 'fixed', left: 20, bottom: 74, maxWidth: 420, color: '#d9d9e0', background: 'rgba(30,30,34,.86)', padding: '10px 14px', borderRadius: 12, fontSize: 14, lineHeight: 1.5 }}
          onClick={(e) => e.stopPropagation()}
        >
          {page.notes}
        </div>
      ) : null}
    </div>
  );
}
