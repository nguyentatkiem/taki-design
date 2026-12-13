import type {TextElement} from '../doc/types'

// Curved text: one line along an arc. Positive curve bends up (smile upside down),
// negative bends down.
export function curvedGeometry(el: Pick<TextElement, 'curve' | 'fontSize'>, textWidth: number) {
  const span = Math.min(Math.abs(el.curve) / 100, 0.98) * Math.PI * 2;
  // Text on the inside of a circle needs extra room so letters do not collide.
  const inner = el.curve < 0 ? el.fontSize * 0.9 : 0;
  const r = Math.max(textWidth / Math.max(span, 0.01), el.fontSize) + inner;
  const half = span / 2;
  const outer = r + (el.curve > 0 ? el.fontSize : 0);
  const chordW = span >= Math.PI ? 2 * outer : 2 * outer * Math.sin(half);
  const sag = outer - (el.curve > 0 ? r : outer) * Math.cos(Math.min(half, Math.PI));
  return { r, span, w: chordW + el.fontSize * 0.6, h: sag + el.fontSize * 1.3 };
}
