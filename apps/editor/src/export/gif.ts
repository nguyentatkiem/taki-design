// @ts-expect-error gifenc ships without types
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import type { DesignDoc } from '../doc/design';
import type { DesignSnapshot, Id } from '../doc/types';
import { sceneSeconds } from '../io/soundtrack';
import {drawTransition,motionDuration,transitionMs} from '../render/motion';
import { pageSvg, rasterize } from './render';

// Animated GIF of pages and their entrance animations. 15 frames a second and
// at most 720 px on the long side keep files small enough to post anywhere.

const FPS = 15;

export async function renderGif(
  doc: DesignDoc,
  snap: DesignSnapshot,
  pageIds: Id[],
  opts: { onProgress?: (done: number, total: number) => void; loop?: boolean; signal?: AbortSignal },
): Promise<Blob> {
  const scale = Math.min(1, 720 / Math.max(snap.meta.width, snap.meta.height));
  const width = Math.max(1,Math.round(snap.meta.width * scale));
  const height = Math.max(1,Math.round(snap.meta.height * scale));
  const gif = GIFEncoder();
  const plans = pageIds.map((id) => {
    const page = snap.pages[id];
    const animLen=Math.max(motionDuration(page.elementIds.map(e=>snap.elements[e])),id===pageIds[0]?0:transitionMs[page.transition]);
    const hold = Math.max(10, Math.round(sceneSeconds(page.duration) * 100) * 10);
    const frames = Math.min(Math.ceil(hold / 1000 * FPS), Math.ceil(animLen / 1000 * FPS) + 1);
    return { id, hold, frames };
  });
  const total = plans.reduce((a, p) => a + p.frames, 0);
  let n = 0;
  const out=document.createElement('canvas');out.width=width;out.height=height;
  const ctx=out.getContext('2d',{willReadFrequently:true})!;
  for (const plan of plans) {
    for (let f = 0; f < plan.frames; f++) {
      opts.signal?.throwIfAborted();
      const t = Math.round(f * 100 / FPS) * 10;
      const svg = await pageSvg(doc, snap, plan.id, { time: t, idPrefix: `g${n}-` });
      const canvas = await rasterize(svg, snap.meta.width, snap.meta.height, scale, '#FFFFFF');
      drawTransition(ctx,canvas,plan.id===pageIds[0]?'none':snap.pages[plan.id].transition,t);
      const data = ctx.getImageData(0, 0, width, height).data;
      const palette = quantize(data, 256);
      const index = applyPalette(data, palette);
      // The last frame of a page holds for the rest of its duration.
      const next = f === plan.frames - 1 ? plan.hold : Math.round((f + 1) * 100 / FPS) * 10;
      const delay = next - t;
      gif.writeFrame(index, width, height, { palette, delay, repeat: opts.loop === false ? -1 : 0 });
      n++;
      opts.onProgress?.(n, total);
      if (n % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }
  }
  gif.finish();
  return new Blob([gif.bytes()], { type: 'image/gif' });
}
