import * as Y from 'yjs';
import type { DesignDoc } from '../doc/design';
import type { Id } from '../doc/types';
import { getMedia, mediaReferences } from '../io/media';

export { readTavlaFile, TAVLA_MAGIC } from './portable'
import { encodePortable } from './portable'

export async function writeTavlaFile(doc: DesignDoc): Promise<Blob> {
  const update = Y.encodeStateAsUpdate(doc.ydoc);
  const ids = [...new Set(mediaReferences(doc.snapshot).map(item => item.mediaId))];
  const media = (await Promise.all(ids.map(async (id) => ({ id, blob: await getMedia(id) })))).filter((m): m is { id: Id; blob: Blob } => !!m.blob);
  if (media.length !== ids.length) throw Error('Thiếu dữ liệu đa phương tiện để tạo bản sao đầy đủ.');
  return encodePortable(update,media)
}
