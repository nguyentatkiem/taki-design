// PowerPoint can assign a different width or height to each track. Existing TAKI
// tables, including tables resized to a new grid, default to equal tracks.
export function tableTracks(count: number, span: number, weights?: number[]) {
  const total = weights?.length === count && weights.every(v => Number.isFinite(v) && v > 0)
    ? weights.reduce((sum, value) => sum + value, 0) : 0;
  let offset = 0;
  return Array.from({length: count}, (_, i) => {
    const size = total ? span * weights![i] / total : span / count;
    const start = offset;
    offset += size;
    return { start, size };
  });
}
