import type { DesignSnapshot, Id, VideoElement } from '../doc/types';
import { playMusic, playSceneTrack, sceneStart } from '../io/soundtrack';
import { clipLength, getMedia } from '../io/media';

// The sound of an exported video: the design's soundtrack underneath, then
// every clip that is not muted, placed at its page's start, trimmed, looped
// and set to its volume, all mixed down offline.

export const SAMPLE_RATE = 48000;

export interface PageSpan {
  id: Id;
  start: number; // seconds into the export
  length: number; // seconds
}

export async function mixSound(snap: DesignSnapshot, spans: PageSpan[]): Promise<AudioBuffer | null> {
  const clips: { el: VideoElement; span: PageSpan }[] = [];
  for (const span of spans) {
    for (const id of snap.pages[span.id].elementIds) {
      const el = snap.elements[id];
      if (el?.type === 'video' && !el.muted && !el.hidden && el.volume > 0) clips.push({ el, span });
    }
  }
  const track = snap.meta.soundtrack;
  const sceneTracks = spans.flatMap(span => (snap.pages[span.id].audioTracks ?? [])
    .filter(layer => !layer.muted && layer.volume > 0 && layer.offset < span.length)
    .map(layer => ({ layer, span })));
  if (!clips.length && !sceneTracks.length && (!track || track.muted || track.volume <= 0)) return null;
  const total = spans.reduce((a, s) => Math.max(a, s.start + s.length), 0);
  const ctx = new OfflineAudioContext(2, Math.ceil(total * SAMPLE_RATE), SAMPLE_RATE);
  const decoded = new Map<Id, AudioBuffer | null>();
  let any = false;

  async function loadTrack(id: Id, name: string) {
    const previous = decoded.get(id);
    if (previous) return previous;
    const blob = await getMedia(id);
    if (!blob) throw Error(`Thiếu tệp nhạc “${name}”. Hãy chọn lại tệp trong mục Âm thanh.`);
    const buffer = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => {
      throw Error(`Không đọc được “${name}”. Hãy thay tệp âm thanh.`);
    });
    decoded.set(id, buffer);
    return buffer;
  }
  if (track && !track.muted && track.volume > 0) {
    const buf = await loadTrack(track.mediaId, track.name);
    const projectEnd = sceneStart(snap);
    // Keep adjacent scenes on one source. A jump in the selection seeks the music.
    const sections: { position: number; start: number; length: number }[] = [];
    for (const span of spans) {
      const position = sceneStart(snap, span.id);
      const last = sections[sections.length - 1];
      if (last && Math.abs(last.position + last.length - position) < 1 / 30)
        last.length += span.length;
      else sections.push({ position, start: span.start, length: span.length });
    }
    for (const section of sections) {
      const end = Math.max(projectEnd, section.position + section.length);
      if (playMusic(ctx, buf, track, section.position, end, section.length, section.start)) any = true;
    }
  }
  for (const { layer, span } of sceneTracks) {
    const buffer = await loadTrack(layer.mediaId, layer.name);
    if (playSceneTrack(ctx, buffer, layer, 0, span.length, span.start)) any = true;
  }
  for (const { el, span } of clips) {
    if (!decoded.has(el.mediaId)) {
      const blob = await getMedia(el.mediaId);
      let buf: AudioBuffer | null = null;
      // A clip without a sound track fails to decode; it simply adds nothing.
      if (blob) buf = await ctx.decodeAudioData(await blob.arrayBuffer()).catch(() => null);
      decoded.set(el.mediaId, buf);
    }
    const buf = decoded.get(el.mediaId);
    if (!buf) continue;
    any = true;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = el.volume;
    src.connect(gain).connect(ctx.destination);
    const len = clipLength(el);
    if (el.loop) {
      src.loop = true;
      src.loopStart = el.trimStart;
      src.loopEnd = el.trimStart + len;
      src.start(span.start, el.trimStart);
      src.stop(span.start + span.length);
    } else src.start(span.start, el.trimStart, Math.min(len, span.length));
  }
  return any ? ctx.startRendering() : null;
}

// AAC where the browser can encode it, Opus otherwise; both fit in an MP4.
export async function pickAudioCodec(): Promise<{ muxer: 'aac' | 'opus'; config: AudioEncoderConfig } | null> {
  if (typeof AudioEncoder === 'undefined') return null;
  const base = { sampleRate: SAMPLE_RATE, numberOfChannels: 2, bitrate: 160_000 };
  for (const [muxer, codec] of [
    ['aac', 'mp4a.40.2'],
    ['opus', 'opus'],
  ] as const) {
    const config = { ...base, codec };
    const ok = await AudioEncoder.isConfigSupported(config).then((r) => r.supported).catch(() => false);
    if (ok) return { muxer, config };
  }
  return null;
}

export async function encodeSound(buffer: AudioBuffer, config: AudioEncoderConfig, onChunk: (c: EncodedAudioChunk, m?: EncodedAudioChunkMetadata) => void, signal?: AbortSignal) {
  let failed: unknown = null;
  const enc = new AudioEncoder({
    output: (chunk, meta) => { try { onChunk(chunk, meta); } catch (err) { failed = err; } },
    error: err => { failed = err; },
  });
  try {
    enc.configure(config);
    const block = 4096;
    const left = buffer.getChannelData(0);
    const right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left;
    for (let i = 0; i < buffer.length; i += block) {
      signal?.throwIfAborted();
      if (failed) throw failed;
      const n = Math.min(block, buffer.length - i);
      const planes = new Float32Array(n * 2);
      planes.set(left.subarray(i, i + n), 0);
      planes.set(right.subarray(i, i + n), n);
      const data = new AudioData({ format: 'f32-planar', sampleRate: SAMPLE_RATE, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((i / SAMPLE_RATE) * 1e6), data: planes });
      enc.encode(data);
      data.close();
      // Flushing midstream can pad an Opus packet past the next input timestamp.
      while (enc.encodeQueueSize > 16) {
        signal?.throwIfAborted();
        if (failed) throw failed;
        await new Promise(resolve => setTimeout(resolve, 2));
      }
    }
    await enc.flush();
    if (failed) throw failed;
  } finally {
    if (enc.state !== 'closed') enc.close();
  }
}
