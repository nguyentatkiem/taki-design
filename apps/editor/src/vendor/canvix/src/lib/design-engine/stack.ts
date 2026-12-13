// Adapted from Canvix design-engine/layout.ts. See the bundled Canvix MIT license.
export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

const ROLE_WEIGHT: Record<string, number> = {
  headline: 3,
  subline: 2,
  tagline: 1.8,
  body: 2,
  cta: 1.6,
  label: 1,
}

/**
 * Stack content slots vertically inside a band, heights proportional
 * to role weight. Disjoint by construction.
 */
export function stackInRect(rect: Rect, roles: string[], gap = 24): Rect[] {
  const n = roles.length
  if (!n) return []
  const weights = roles.map((r) => ROLE_WEIGHT[r] ?? 1)
  const total = weights.reduce((s, w) => s + w, 0)
  const contentHeight = Math.max(0, rect.height - gap * (n - 1))
  let y = rect.y
  return roles.map((role, i) => {
    const height = (contentHeight * weights[i]) / total
    const out: Rect = { x: rect.x, y, width: rect.width, height }
    y += height + gap
    return out
  })
}
