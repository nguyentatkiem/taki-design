export type Rect = { x: number; y: number; w: number; h: number };
export const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

// The ink colour of a word box: split its pixels into two groups by brightness;
// the smaller group is the lettering.
export function inkColor(data: ImageData, r: Rect) {
  const px: [number, number, number, number][] = [];
  const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y));
  const x1 = Math.min(data.width, Math.ceil(r.x + r.w)), y1 = Math.min(data.height, Math.ceil(r.y + r.h));
  const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0) * (y1 - y0)) / 4000)));
  for (let y = y0; y < y1; y += step)
    for (let x = x0; x < x1; x += step) {
      const i = (y * data.width + x) * 4;
      const d = data.data;
      px.push([d[i], d[i + 1], d[i + 2], lum(d[i], d[i + 1], d[i + 2])]);
    }
  if (!px.length) return '#111111';
  let lo = Math.min(...px.map((p) => p[3])), hi = Math.max(...px.map((p) => p[3]));
  for (let it = 0; it < 8; it++) {
    const a = px.filter((p) => Math.abs(p[3] - lo) <= Math.abs(p[3] - hi));
    const b = px.filter((p) => Math.abs(p[3] - lo) > Math.abs(p[3] - hi));
    if (!a.length || !b.length) break;
    lo = a.reduce((s, p) => s + p[3], 0) / a.length;
    hi = b.reduce((s, p) => s + p[3], 0) / b.length;
  }
  const dark = px.filter((p) => Math.abs(p[3] - lo) <= Math.abs(p[3] - hi));
  const light = px.filter((p) => Math.abs(p[3] - lo) > Math.abs(p[3] - hi));
  const ink = dark.length && light.length ? (dark.length < light.length ? dark : light) : px;
  const avg = (k: 0 | 1 | 2) => ink.reduce((s, p) => s + p[k], 0) / ink.length;
  return hex(avg(0), avg(1), avg(2));
}

// Fills the masked pixels from their surroundings, ring by ring, then adds back
// grain measured around the hole so the patch doesn't look smoothed.
export function fillMasked(img: ImageData, mask: Uint8Array) {
  const { width: W, height: H, data } = img;
  const known = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) known[i] = mask[i] ? 0 : 1;
  let frontier: number[] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (known[i]) continue;
      if ((x > 0 && known[i - 1]) || (x < W - 1 && known[i + 1]) || (y > 0 && known[i - W]) || (y < H - 1 && known[i + W])) frontier.push(i);
    }
  // Grain of the surroundings: mean absolute difference between neighbouring known pixels.
  let gs = 0, gn = 0;
  for (const i of frontier.slice(0, 4000)) {
    for (const j of [i - 2, i + 2, i - 2 * W, i + 2 * W]) {
      if (j < 0 || j >= W * H || !known[j]) continue;
      const k = j + 1;
      if (k < W * H && known[k]) { gs += Math.abs(data[j * 4] - data[k * 4]); gn++; }
    }
  }
  const grain = Math.min(14, gn ? gs / gn : 0);
  const R = 3;
  while (frontier.length) {
    const next = new Set<number>();
    const vals: [number, number, number, number, number][] = [];
    for (const i of frontier) {
      const x = i % W, y = (i / W) | 0;
      let r = 0, g = 0, b = 0, alpha = 0, n = 0;
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (!known[j]) continue;
          const wgt = 1 / (1 + dx * dx + dy * dy);
          const visible = wgt * data[j * 4 + 3] / 255;
          r += data[j * 4] * visible; g += data[j * 4 + 1] * visible; b += data[j * 4 + 2] * visible;
          alpha += visible; n += wgt;
        }
      if (n) vals.push([i, r / (alpha || 1), g / (alpha || 1), b / (alpha || 1), 255 * alpha / n]);
    }
    for (const [i, r, g, b, alpha] of vals) {
      const noise = grain ? (Math.random() - 0.5) * grain * 1.6 : 0;
      data[i * 4] = r + noise; data[i * 4 + 1] = g + noise; data[i * 4 + 2] = b + noise; data[i * 4 + 3] = alpha;
      known[i] = 1;
    }
    for (const [i] of vals) {
      const x = i % W, y = (i / W) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && !known[j]) next.add(j);
    }
    if (!vals.length) break;
    frontier = [...next];
  }
}

export function maskFromRects(W: number, H: number, rects: Rect[], pad: (r: Rect) => number) {
  const m = new Uint8Array(W * H);
  for (const r of rects) {
    const p = pad(r);
    const x0 = Math.max(0, Math.floor(r.x - p)), y0 = Math.max(0, Math.floor(r.y - p));
    const x1 = Math.min(W, Math.ceil(r.x + r.w + p)), y1 = Math.min(H, Math.ceil(r.y + r.h + p));
    for (let y = y0; y < y1; y++) m.fill(1, y * W + x0, y * W + x1);
  }
  return m;
}
