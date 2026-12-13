import { makeText, NO_EFFECT } from '../doc/factory';
import type { TextElement } from '../doc/types';
import type { FoundText } from './layers';
import type { Look } from './looks';

export function textEl(t: FoundText, look: Look | null, sx: number, sy: number): TextElement {
  const head = t.role === 'headline';
  const font = look ? (head ? look.type.headline.font : look.type.body.font) : 'Host Grotesk';
  const weight = look ? (head ? look.type.headline.weight : look.type.body.weight) : head ? 700 : 500;
  const size = Math.max(10, Math.round(t.fontSize * sy));
  return makeText({
    text: t.text,
    x: Math.round(t.x * sx),
    y: Math.round(t.y * sy),
    w: Math.max(40, Math.round(t.w * sx * 1.08)),
    h: Math.round(t.h * sy),
    fontFamily: font,
    fontSize: size,
    fontWeight: weight,
    color: t.color,
    align: t.align,
    lineHeight: head ? 0.98 : 1.2,
    letterSpacing: head ? -20 : 0,
    uppercase: t.upper,
    role: t.role === 'headline' ? 'heading' : t.role === 'subline' ? 'subheading' : 'body',
    effect: NO_EFFECT,
    name: t.role === 'headline' ? 'Headline' : t.role === 'subline' ? 'Second line' : 'Details',
  });
}
