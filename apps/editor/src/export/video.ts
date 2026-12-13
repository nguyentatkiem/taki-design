import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import type { DesignDoc } from '../doc/design';
import type { DesignSnapshot, Id, VideoElement } from '../doc/types';
import { pageAnimationLength } from '../render/animate';
import { captionText, sceneMs } from '../io/captions';
import { drawCaption } from '../render/captions';
import { clipTime, frameDataUrl, loadVideo, mediaUrl } from '../io/media';
import { encodeSound, mixSound, pickAudioCodec } from './audio';
import { pageSvg, rasterize } from './render';

// Renders pages with their entrance animations and video clips into an MP4,
// frame by frame, with WebCodecs, plus the clips' mixed sound. Frames after the
// last animation are reused on pages without video, so still pages are cheap.

const FPS = 30;

export async function renderAnimationVideo(
  doc: DesignDoc,
  snap: DesignSnapshot,
  pageIds: Id[],
  opts: { scale: number; audio?: boolean; captions?: boolean; signal?: AbortSignal; onProgress?: (done: number, total: number) => void },
): Promise<Blob> {
  if (typeof VideoEncoder === 'undefined') throw new Error('Trình duyệt này thiếu bộ mã hóa video. Hãy dùng bản desktop hoặc trình duyệt hỗ trợ WebCodecs.');
  const long = Math.max(snap.meta.width, snap.meta.height) * opts.scale;
  const fit = Math.min(1, 1920 / long);
  const scale = opts.scale * fit;
  const width = even(snap.meta.width * scale);
  const height = even(snap.meta.height * scale);

  const clipsOf = (id: Id) =>
    snap.pages[id].elementIds.map((e) => snap.elements[e]).filter((e): e is VideoElement => e?.type === 'video' && !e.hidden);
  let elapsedMs = 0, assignedFrames = 0;
  const plans = pageIds.map((id) => {
    const page = snap.pages[id];
    const animLen = pageAnimationLength(page.elementIds.map((e) => snap.elements[e]?.anim));
    const clips = clipsOf(id);
    const startMs = elapsedMs;
    elapsedMs += sceneMs(page);
    // Quantize absolute boundaries so repeated fractional scenes cannot accumulate drift.
    const endFrame = Math.max(assignedFrames+1, Math.ceil(elapsedMs*FPS/1000));
    const frames = endFrame-assignedFrames;
    assignedFrames = endFrame;
    return { id, frames, startMs, animLen, transition: page.transition, clips };
  });

  let start = 0;
  const spans = plans.map((p) => {
    const s = { id: p.id, start, length: p.frames / FPS };
    start += s.length;
    return s;
  });
  opts.signal?.throwIfAborted();
  const sound = opts.audio === false ? null : await mixSound(snap, spans);
  opts.signal?.throwIfAborted();
  const codec = sound ? await pickAudioCodec() : null;

  if (sound && !codec) throw Error('Trình duyệt thiếu bộ mã hóa âm thanh. Hãy dùng Chrome hoặc bỏ chọn Xuất kèm âm thanh.');

  const baseConfig = {width, height, framerate:FPS, bitrate:Math.max(64000,Math.round(width*height*6))};
  const codecs = [
    {codec:width*height>1920*1080?'avc1.640033':'avc1.640028', mux:'avc'},
    {codec:'avc1.42002a',mux:'avc'}, {codec:'vp09.00.41.08',mux:'vp9'},
  ] as const;
  let selected:typeof codecs[number]|undefined;
  for (const candidate of codecs) {
    if ((await VideoEncoder.isConfigSupported({...baseConfig,codec:candidate.codec})).supported) {selected=candidate;break;}
  }
  if (!selected) throw Error('Thiết bị thiếu bộ mã hóa MP4 phù hợp. Thử cạnh dài 720 px hoặc xuất GIF.');
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: { codec: selected.mux, width, height, frameRate: FPS },
    audio: sound && codec ? { codec: codec.muxer, numberOfChannels: 2, sampleRate: sound.sampleRate } : undefined,
    firstTimestampBehavior: 'offset',
    fastStart: 'in-memory',
  });
  if (sound && codec) await encodeSound(sound, codec.config, (chunk, meta) => muxer.addAudioChunk(chunk, meta), opts.signal);
  let failed: unknown = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => { try { muxer.addVideoChunk(chunk, meta); } catch (err) { failed = err; } },
    error: (e) => (failed = e),
  });
  const players = new Map<Id, HTMLVideoElement>();
  try {
    encoder.configure({...baseConfig, codec:selected.codec});
    for (const p of plans)
      for (const c of p.clips) {
        if (players.has(c.mediaId)) continue;
        const src = await mediaUrl(c.mediaId);
        if (!src) throw Error('Thiếu tệp video trong dự án.');
        players.set(c.mediaId, await loadVideo(src));
      }

    const total = plans.reduce((a, p) => a + p.frames, 0);
    let n = 0;
    let previous: HTMLCanvasElement | null = null;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d')!;
    let overlay: HTMLCanvasElement | undefined;
    let lastCaption = '';

    for (const plan of plans) {
      let finalFrame:HTMLCanvasElement|null=null;
      let still: HTMLCanvasElement | null = null;
      for (let f = 0; f < plan.frames; f++) {
        opts.signal?.throwIfAborted();
        if (failed) throw failed;
        const t = Math.max(0, n*1000/FPS - plan.startMs);
        let canvas: HTMLCanvasElement;
        if (still && t > plan.animLen + 50) canvas = still;
        else {
          let videoFrames: Record<Id, string> | undefined;
          if (plan.clips.length) {
            videoFrames = {};
            for (const c of plan.clips) {
              const v = players.get(c.mediaId);
              if (v) videoFrames[c.id] = await frameDataUrl(v, clipTime(c, t / 1000), Math.min(1920, Math.max(c.w, c.h) * scale));
            }
          }
          const svg = await pageSvg(doc, snap, plan.id, { time: t, idPrefix: `v${n}-`, videoFrames });
          canvas = await rasterize(svg, snap.meta.width, snap.meta.height, scale, '#FFFFFF');
          if (t > plan.animLen + 50 && !plan.clips.length) still = canvas;
        }
        finalFrame=canvas;
        ctx.globalAlpha = 1;
        ctx.drawImage(canvas, 0, 0, width, height);
        // Cross fade from the previous page for pages with a fade transition.
        if (previous && plan.transition !== 'none' && t < 450) {
          ctx.globalAlpha = 1 - t / 450;
          ctx.drawImage(previous, 0, 0, width, height);
          ctx.globalAlpha = 1;
        }
        if (opts.captions !== false) {
          const text = captionText(snap.pages[plan.id].captions, t);
          if (text) {
            if (!overlay) {
              overlay = document.createElement('canvas');
              overlay.width = width;
              overlay.height = height;
            }
            if (text !== lastCaption) {
              const layer = overlay.getContext('2d')!;
              layer.clearRect(0,0,width,height);
              drawCaption(layer,text,width,height);
              lastCaption = text;
            }
            ctx.drawImage(overlay,0,0);
          }
        }
        const frame = new VideoFrame(out, { timestamp: Math.round((n * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
        encoder.encode(frame, { keyFrame: n % (FPS * 2) === 0 });
        frame.close();
        n++;
        if (n % 5 === 0) opts.onProgress?.(n, total);
        // Let the encoder drain so memory stays flat on long videos.
        while (encoder.encodeQueueSize > 8) { opts.signal?.throwIfAborted(); if (failed) throw failed; await new Promise(r=>setTimeout(r,2)); }
      }
      previous = finalFrame;
    }
    await encoder.flush();
    if (failed) throw failed;
    opts.signal?.throwIfAborted();
    muxer.finalize();
    opts.onProgress?.(total, total);
    return new Blob([target.buffer], { type: 'video/mp4' });
  } finally {
    if(encoder.state!=='closed')encoder.close();
    players.forEach((v) => {
      v.removeAttribute('src');
      v.load();
    });
  }
}

function even(n: number) {
  return Math.max(2, Math.round(n / 2) * 2);
}
