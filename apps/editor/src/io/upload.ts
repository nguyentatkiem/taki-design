import type { Editor } from '../editor/Editor';
import { newId } from '../doc/design';
import type { Asset, Id, Soundtrack } from '../doc/types';
import { makeSvg, makeVideo } from '../doc/factory';
import {addUpload} from './uploads';
import {db} from './db';
import { grabFrame, loadVideo, putMedia } from './media';
import { parseSvg } from '../render/ElementView';
import type { Point } from '../lib/geom';
import { sanitizeSvg as cleanSvg } from '../render/safe';

const MAX_SIDE = 3200;

// Decode an image file, downscale huge photos, and return bytes to store in the design.
export async function prepareImage(blob: Blob, name = 'image'): Promise<Asset> {
  const bitmap = await createImageBitmap(blob);
  const { width, height } = bitmap;
  if (width * height > 40_000_000) {
    bitmap.close();
    throw Error('Ảnh vượt 40 triệu điểm ảnh.');
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
  let bytes: Uint8Array;
  let mime = blob.type || 'image/png';
  let w = width;
  let h = height;
  if (scale < 1 || !/^image\/(png|jpeg|webp|gif)$/.test(mime)) {
    w = Math.max(1, Math.round(width * scale));
    h = Math.max(1, Math.round(height * scale));
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const keepAlpha = mime === 'image/png' || mime === 'image/webp' || mime === 'image/gif';
    mime = keepAlpha ? 'image/png' : 'image/jpeg';
    const out = await canvas.convertToBlob({ type: mime, quality: 0.9 });
    bytes = new Uint8Array(await out.arrayBuffer());
  } else {
    bytes = new Uint8Array(await blob.arrayBuffer());
  }
  bitmap.close();
  return { id: newId(), mime, width: w, height: h, name, bytes };
}

export function sanitizeSvg(svg: string): string | null {
  const clean = cleanSvg(svg);
  if (!clean) return null;
  const root = clean.match(/^\s*<svg([^>]*)>/i)?.[1] ?? '';
  if (/\sviewBox=/i.test(root)) return clean;
  const w = parseFloat(root.match(/\swidth="([\d.]+)/i)?.[1] ?? '0');
  const h = parseFloat(root.match(/\sheight="([\d.]+)/i)?.[1] ?? '0');
  return w && h ? clean.replace(/<svg/i, `<svg viewBox="0 0 ${w} ${h}"`) : clean;
}

export async function preparePhoto(file:File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 8*1024*1024)
    throw Error('Chọn ảnh PNG, JPEG hoặc WebP tối đa 8 MiB.')
  return prepareImage(file,file.name)
}

export async function importPhoto(editor: Editor, file: File, at?: Point, replaceId?: Id | null) {
  const pageId = editor.state.activePageId
  const asset = await preparePhoto(file)
  if (!pageId || editor.doc.ydoc.isDestroyed || pageId !== editor.state.activePageId) throw Error('Trang đã thay đổi. Vui lòng chọn lại ảnh.')
  const target = replaceId && editor.s.elements[replaceId]
  if (replaceId && (!target || target.type !== 'image' || target.locked || editor.s.elementPage[replaceId] !== pageId))
    throw Error('Khung ảnh đã thay đổi hoặc đang khóa.')
  editor.doc.addAsset(asset)
  if (target) {
    editor.replaceImage(target.id, asset.id, asset.width, asset.height)
    editor.select([target.id], {expandGroups:false})
  } else editor.addImageAsset(asset.id, asset.width, asset.height, at, false)
  await addUpload(asset).catch(()=>editor.toast('Đã chèn ảnh vào thiết kế. Kho tải lên không đủ chỗ hoặc chưa sẵn sàng.'))
}

export async function importFiles(editor: Editor, files: File[], opts: { at?: Point; replaceId?: Id | null; audioOnPage?:boolean } = {}) {
  const pageId = editor.state.activePageId;
  let offset = 0;
  for (const file of files) {
    if (!pageId || pageId !== editor.state.activePageId || editor.doc.ydoc.isDestroyed) return;
    const at = opts.at ? { x: opts.at.x + offset, y: opts.at.y + offset } : undefined;
    offset += 32;
    if (file.type === 'image/svg+xml' || file.name.endsWith('.svg')) {
      const clean = sanitizeSvg(await file.text());
      if (pageId !== editor.state.activePageId || editor.doc.ydoc.isDestroyed) return;
      if (!clean) {
        editor.toast(`Không đọc được ${file.name}`);
        continue;
      }
      const [, , vw, vh] = parseSvg(clean).viewBox.split(/[\s,]+/).map(Number);
      const el = editor.fitToPage(makeSvg(clean, { w: vw || 200, h: vh || 200, name: file.name }), 0.5);
      editor.add([el], { at });
      continue;
    }
    if (file.type.startsWith('image/')) {
      try {
        const target = files.length === 1 && opts.replaceId ? editor.s.elements[opts.replaceId] : null;
        await importPhoto(editor, file, at, target?.type === 'image' && !target.locked ? target.id : null);
      } catch (error) {
        editor.toast(error instanceof Error ? error.message : 'Không mở được ảnh.');
      }
      continue;
    }
    if (file.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus)$/i.test(file.name)) {
      await importSoundtrack(editor, file, opts.audioOnPage?{pageId}:undefined);
      continue;
    }
    if (file.type.startsWith('video/') || /\.(mp4|m4v|mov|webm)$/i.test(file.name)) {
      await importVideo(editor, file, at);
      continue;
    }
    editor.toast(`Chưa hỗ trợ định dạng của ${file.name}`);
  }
}

const MAX_VIDEO = 500 * 1024 * 1024;
const PEAKS = 160;

// Use the same decoder, waveform and local media store for songs and scene recordings.
export async function importSoundtrack(editor: Editor, file: File, scene?: { pageId: Id; replace?: Id }) {
  if (file.size > MAX_VIDEO) return editor.toast(`${file.name} vượt quá 500 MB`);
  try {
    const ctx = new OfflineAudioContext(1, 1, 44100);
    const buf = await ctx.decodeAudioData(await file.arrayBuffer());
    const data = buf.getChannelData(0);
    const step = Math.max(1, Math.floor(data.length / PEAKS));
    const raw: number[] = [];
    for (let i = 0; i < PEAKS; i++) {
      let m = 0;
      for (let j = i * step; j < Math.min(data.length, (i + 1) * step); j += 16) m = Math.max(m, Math.abs(data[j]));
      raw.push(m);
    }
    const mediaId = newId();
    if (scene && (!editor.s.pages[scene.pageId] || editor.doc.ydoc.isDestroyed)) return;
    await putMedia(mediaId, file, scene ? editor.s.meta.id : undefined);
    if (editor.doc.ydoc.isDestroyed) return;
    const top = Math.max(0.0001, ...raw);
    const track: Soundtrack = {
      mediaId, name: file.name.replace(/\.[a-z0-9]+$/i, ''), mime: file.type || 'audio/mpeg',
      duration: buf.duration, trimStart: 0, volume: scene ? 1 : 0.8, fadeOut: !scene, loop: !scene,
      peaks: raw.map(v => Math.round(v / top * 100) / 100),
    };
    if (scene) {
      if (!editor.s.pages[scene.pageId]) return;
      const id = scene.replace ?? newId();
      editor.doc.editSceneTracks(scene.pageId, tracks => scene.replace
        ? tracks.map(old => old.id === id ? { ...track, id, offset: old.offset, volume: old.volume, muted: !!old.muted, fadeOut: old.fadeOut, loop: old.loop } : old)
        : [...tracks, { ...track, id, offset: 0 }]);
      if (editor.state.activePageId === scene.pageId)
        editor.ui.set({ panel: 'audio', audioScope: 'scene', audioTrackId: id });
    } else {
      const old = editor.s.meta.soundtrack;
      editor.doc.setMeta({ soundtrack: { ...track, volume: old?.volume ?? track.volume, fadeOut: old?.fadeOut ?? true, muted: !!old?.muted } });
      editor.ui.set({ panel: 'audio', audioScope: 'music' });
    }
    editor.toast(`${file.name} đã được thêm vào thiết kế`);
  } catch {
    editor.toast(`Không đọc được tệp âm thanh ${file.name}`);
  }
}

async function importVideo(editor: Editor, file: File, at?: Point) {
  const pageId = editor.state.activePageId;
  const active = () => !!pageId && editor.state.activePageId===pageId && !editor.doc.ydoc.isDestroyed;
  if (file.size > MAX_VIDEO) return editor.toast(`${file.name} vượt quá 500 MB. Hãy cắt ngắn video.`);
  editor.toast(`Đang chèn ${file.name}`);
  const url = URL.createObjectURL(file);
  try {
    const v = await loadVideo(url);
    const duration = await realDuration(v);
    const poster = await prepareImage(await grabFrame(v, Math.min(0.05, duration / 2)), `${file.name} poster`);
    const mediaId = newId();
    if (!active()) return;
    await putMedia(mediaId, file);
    if (!active()) {
      await db.del('media', mediaId);
      return;
    }
    editor.doc.addAsset(poster);
    const el = makeVideo({
      mediaId,
      posterId: poster.id,
      mime: file.type || 'video/mp4',
      duration,
      trimEnd: duration,
      w: v.videoWidth || 640,
      h: v.videoHeight || 360,
      name: file.name,
    } as Parameters<typeof makeVideo>[0]);
    editor.add([editor.fitToPage(el, 0.7)], { at });
    // A page plays at least as long as the clip on it, like Canva's video pages.
    const pid = editor.state.activePageId;
    if (pid && editor.s.pages[pid] && editor.s.pages[pid].duration < duration) editor.doc.updatePage(pid, { duration: Math.ceil(duration * 10) / 10 });
  } catch {
    editor.toast(`Trình duyệt không phát được ${file.name}`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

// Recorded webm files often report an infinite duration until you seek to the end.
async function realDuration(v: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(v.duration) && v.duration > 0) return v.duration;
  await new Promise<void>((resolve) => {
    v.ondurationchange = () => Number.isFinite(v.duration) && resolve();
    v.currentTime = 1e9;
    setTimeout(resolve, 3000);
  });
  const d = Number.isFinite(v.duration) ? v.duration : v.currentTime;
  v.currentTime = 0;
  return d || 1;
}

export function pickFiles(accept = 'image/*,.svg,video/*,audio/*'): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = accept;
    input.onchange = () => resolve([...(input.files ?? [])]);
    input.click();
  });
}

export async function assetFromUrl(url: string, name: string, credit?: string): Promise<Asset> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const asset = await prepareImage(await res.blob(), name);
  return { ...asset, credit };
}
