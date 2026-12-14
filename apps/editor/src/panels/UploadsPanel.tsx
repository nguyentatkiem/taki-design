import { useEffect, useState } from 'react';
import { useEditor } from '../editor/Editor';
import { importFiles, pickFiles } from '../io/upload';
import {UploadLibrary} from './UploadLibrary';
import { Icon } from '../ui/icons';
import { Section } from './controls';
import { addCustomFont, listCustomFonts } from '../fonts/custom';

export default function UploadsPanel() {
  const editor = useEditor();
  const [over, setOver] = useState(false);
  const [fonts, setFonts] = useState<string[]>([]);
  useEffect(() => {listCustomFonts().then(setFonts).catch(()=>{})}, []);
  return (
    <>
      <div
        className={`dropzone ${over ? 'is-over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          importFiles(editor, [...e.dataTransfer.files]);
        }}
      >
        <div style={{ fontWeight: 600, margin: '8px 0 2px' }}>Drop photos and videos here</div>
        <div className="hint" style={{ marginBottom: 12 }}>
          PNG, JPG, WebP, GIF, SVG, MP4, MOV and WebM. They stay on this device.
        </div>
        <button className="btn btn-ink" onClick={async () => importFiles(editor, await pickFiles())}>
          <Icon name="upload" /> Upload files
        </button>
      </div>
      <UploadLibrary/>
      <Section title="Your fonts">
        <p className="hint" style={{ margin: '0 0 8px' }}>
          Add a font file you own. It works in every design on this device.
        </p>
        <button
          className="btn btn-outline btn-block"
          onClick={async () => {
            const files = await pickFiles('.ttf,.otf,.woff,.woff2');
            for (const f of files) {
              try {
                const fam = await addCustomFont(f);
                editor.toast(`${fam} is ready in the font menu`);
              } catch {
                editor.toast(`Could not read ${f.name}`);
              }
            }
            setFonts(await listCustomFonts());
          }}
        >
          <Icon name="font" /> Upload a font
        </button>
        {fonts.map((f) => (
          <div key={f} className="menu-item" style={{ fontFamily: `"${f}"`, fontSize: 17 }}>
            {f}
          </div>
        ))}
      </Section>
    </>
  );
}
