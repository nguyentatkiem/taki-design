import type { DesignSnapshot, SceneAudio, Soundtrack } from '../doc/types';

export function sceneSeconds(duration: number) {
  return Number.isFinite(duration) && duration > 0 ? duration : 5;
}

export function sceneStart(snap: DesignSnapshot, pageId?: string) {
  let seconds = 0;
  for (const id of snap.pageOrder) {
    if (id === pageId) break;
    const page = snap.pages[id];
    if (page && !page.hidden) seconds += sceneSeconds(page.duration);
  }
  return seconds;
}

export function musicWindow(track: Soundtrack, duration = track.duration) {
  const end = Math.max(0, Math.min(duration, track.trimEnd ?? duration));
  const start = Math.max(0, Math.min(end, track.trimStart));
  return { start, end, length: end - start };
}

// The preview and MP4 render use the same clock, including a single-page export.
export function playMusic(ctx: BaseAudioContext, buffer: AudioBuffer, track: Soundtrack,
  position: number, projectEnd: number, available: number, when = ctx.currentTime) {
  const { start, end, length } = musicWindow(track, buffer.duration);
  const loop = track.loop !== false;
  const stop = loop ? projectEnd : Math.min(projectEnd, length);
  const seconds = Math.min(available, stop - position);
  if (length <= 0 || seconds <= 0 || track.muted || track.volume <= 0) return null;
  const gain = ctx.createGain();
  const fade = track.fadeOut ? Math.min(2, stop) : 0;
  const volume = (t: number) => track.volume * (fade ? Math.min(1, Math.max(0, (stop - t) / fade)) : 1);
  gain.gain.setValueAtTime(volume(position), when);
  if (fade && position + seconds > stop - fade) {
    const untilFade = stop - fade - position;
    if (untilFade > 0) gain.gain.setValueAtTime(track.volume, when + untilFade);
    gain.gain.linearRampToValueAtTime(volume(position + seconds), when + seconds);
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = loop;
  src.loopStart = start;
  src.loopEnd = end;
  src.connect(gain).connect(ctx.destination);
  src.start(when, start + (loop ? position % length : position));
  src.stop(when + seconds);
  return src;
}

// Position is a time on this scene's clock; "when" is a time on the audio clock.
export function playSceneTrack(ctx: BaseAudioContext, buffer: AudioBuffer, track: SceneAudio,
  position: number, sceneLength: number, when = ctx.currentTime) {
  const offset = Math.max(0, track.offset);
  const start = Math.max(position, offset);
  if (start >= sceneLength) return null;
  return playMusic(ctx, buffer, track, start - offset, sceneLength - offset,
    sceneLength - start, when + start - position);
}
