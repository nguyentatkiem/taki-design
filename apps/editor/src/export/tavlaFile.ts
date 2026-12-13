import * as Y from 'yjs';
import type { DesignDoc } from '../doc/design';
import type { Id } from '../doc/types';
import { getMedia } from '../io/media';

// Files start with a short marker so OpenTempl can tell its files from random binaries.
// TAVLA1 is the design alone. TAVLA2 adds video clips: a little-endian length,
// a JSON header naming each clip, the design, then the clips' bytes in order.
// The TAVLA markers stay: they are the file format, and old files must keep opening.
export const TAVLA_MAGIC = new TextEncoder().encode('TAVLA1\n');
const TAVLA2_MAGIC = new TextEncoder().encode('TAVLA2\n');

interface TavlaHeader {
  update: number;
  media: { id: Id; mime: string; size: number }[];
}

export async function writeTavlaFile(doc: DesignDoc): Promise<Blob> {
  const update = Y.encodeStateAsUpdate(doc.ydoc);
  const track = doc.snapshot.meta.soundtrack;
  const ids = [...new Set([...Object.values(doc.snapshot.elements).flatMap((e) => (e.type === 'video' ? [e.mediaId] : [])), ...(track ? [track.mediaId] : [])])];
  const media = (await Promise.all(ids.map(async (id) => ({ id, blob: await getMedia(id) })))).filter((m): m is { id: Id; blob: Blob } => !!m.blob);
  if (media.length !== ids.length) throw Error('Thiếu dữ liệu đa phương tiện để tạo bản sao đầy đủ.');
  if (!media.length) return new Blob([TAVLA_MAGIC, update as BlobPart], { type: 'application/x-opentempl' });
  const header: TavlaHeader = { update: update.length, media: media.map((m) => ({ id: m.id, mime: m.blob.type, size: m.blob.size })) };
  const hb = new TextEncoder().encode(JSON.stringify(header));
  const len = new Uint8Array(4);
  new DataView(len.buffer).setUint32(0, hb.length, true);
  return new Blob([TAVLA2_MAGIC, len, hb, update as BlobPart, ...media.map((m) => m.blob)], { type: 'application/x-opentempl' });
}

export function readTavlaFile(bytes: Uint8Array): { update: Uint8Array; media: { id: Id; blob: Blob }[] } | null {
  const starts = (m: Uint8Array) => m.every((b, i) => bytes[i] === b);
  if (starts(TAVLA_MAGIC) && bytes.length > TAVLA_MAGIC.length) return { update: bytes.subarray(TAVLA_MAGIC.length), media: [] };
  if (!starts(TAVLA2_MAGIC)) return null;
  let at = TAVLA2_MAGIC.length;
  if (bytes.length < at + 4) return null;
  const hlen = new DataView(bytes.buffer, bytes.byteOffset + at, 4).getUint32(0, true);
  at += 4;
  if (hlen > 1048576 || hlen > bytes.length - at) return null;
  const header = JSON.parse(new TextDecoder().decode(bytes.subarray(at, at + hlen))) as TavlaHeader;
  at += hlen;
  if (!header || !Number.isSafeInteger(header.update) || header.update < 1 || !Array.isArray(header.media) || header.media.length > 1000) return null;
  const seen = new Set<string>();
  let length = header.update;
  for (const m of header.media) {
    if (!m || typeof m.id !== 'string' || seen.has(m.id) || typeof m.mime !== 'string' || !Number.isSafeInteger(m.size) || m.size < 0) return null;
    seen.add(m.id); length += m.size;
  }
  if (length !== bytes.length - at) return null;
  const update = bytes.subarray(at, at + header.update);
  at += header.update;
  const media = header.media.map((m) => {
    const blob = new Blob([bytes.slice(at, at + m.size)], { type: m.mime });
    at += m.size;
    return { id: m.id, blob };
  });
  return { update, media };
}
