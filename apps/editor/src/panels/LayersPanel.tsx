import { normalize } from '../taki/browse';
import { shapeNames } from '../taki/shape-names';
import { useEffect, useMemo, useRef, useState } from "react";
import { useEditor } from "../editor/Editor";
import { useDoc, useFontsVersion, useUI } from "../editor/hooks";
import type { Element } from "../doc/types";
import { Icon } from "../ui/icons";
import { ElementView } from "../render/ElementView";
import { RenderContext, type RenderEnv } from "../render/RenderContext";

function describe(el: Element) {
  if (el.name) return el.name;
  switch (el.type) {
    case "text":
      return el.text.replace(/\s+/g, " ").trim().slice(0, 80) || "Văn bản trống";
    case "shape":
      return shapeNames[el.shape];
    case "image":
      return el.assetId ? "Hình ảnh" : "Khung trống";
    case "line":
      return el.end !== "none" ? "Mũi tên" : "Đường kẻ";
    case "svg":
      return el.source?.split(":").pop() ?? "Đồ họa";
    case "draw":
      return "Nét vẽ";
    case "chart":
      return "Biểu đồ";
    case "qr":
      return "Mã QR";
    case "table":
      return "Bảng";
    default:
      return "Phần tử";
  }
}

export default function LayersPanel() {
  const editor = useEditor();
  const pageId = useUI((s) => s.activePageId);
  const sel = useUI((s) => s.selection);
  const ids = useDoc((s) =>
    pageId ? (s.pages[pageId]?.elementIds ?? []) : [],
  );
  const pageOrder = useDoc((s) => s.pageOrder);
  const list = useRef<HTMLDivElement>(null);
  const elements = useDoc((s) => s.elements);
  const fontsVersion = useFontsVersion();
  const [drag, setDrag] = useState<{
    id: string;
    over: number;
    pos: "above" | "below";
  } | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const needle = normalize(query);
  const top = [...ids].reverse().filter(id => elements[id] && (!needle || normalize(describe(elements[id])).includes(needle)));
  const pageNo = pageId ? pageOrder.indexOf(pageId) + 1 : 0;

  // Picking something on the page brings its row into view, so the list follows the canvas.
  useEffect(() => {
    list.current
      ?.querySelector(".layer-row.is-on")
      ?.scrollIntoView({ block: "nearest" });
  }, [sel]);
  const env: RenderEnv = useMemo(
    () => ({
      assetUrl: (id) => editor.doc.assetUrl(id),
      assetSize: () => undefined,
      fontsVersion,
      mode: "thumb",
      idPrefix: "layer-",
    }),
    [editor, fontsVersion],
  );

  if (!ids.length)
    return (
      <div className="empty">
        <h4>
          Trang {pageNo} chưa có lớp
        </h4>
        <span className="hint">
          Các lớp sẽ xuất hiện tại đây.
        </span>
      </div>
    );

  return (
    <RenderContext.Provider value={env}>
      <input type="search" placeholder="Tìm lớp theo tên hoặc nội dung" aria-label="Tìm lớp"
        value={query} onChange={e=>setQuery(e.target.value)}/>
      <div className="studio-line"><strong>{top.length} lớp · Trang {pageNo}</strong>
        <button onClick={()=>editor.select(top.filter(id=>!elements[id].locked && !elements[id].hidden),{expandGroups:false})}>{needle?'Chọn kết quả':'Chọn tất cả'}</button></div>
      <p className="hint">Kéo để xếp lớp. Nhấp đúp để đổi tên. Giữ Shift để chọn nhiều lớp.</p>
      {!top.length && <p>Không có lớp phù hợp.</p>}
      <div ref={list}>
        {top.map((id, i) => {
          const el = elements[id];
          if (!el) return null;
          const on = sel.includes(id);
          return (
            <div
              key={id}
              className={`layer-row ${on ? "is-on" : ""} ${drag?.id === id ? "is-dragging" : ""} ${drag && drag.over === i && drag.id !== id ? `drop-${drag.pos}` : ""}`}
              data-layer={id}
              tabIndex={0}
              aria-label={describe(el)}
              onKeyDown={e=>{
                if (e.target!==e.currentTarget) return;
                if (e.key==='Enter' || e.key===' ') {
                  e.stopPropagation();e.preventDefault();
                  editor.select([id],{additive:e.shiftKey,expandGroups:false});
                }
                if (e.key==='F2' && !el.locked) setRenaming(id);
              }}
              draggable={!el.locked && renaming!==id}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = "move";
                setDrag({ id, over: i, pos: "above" });
              }}
              onDragOver={(e) => {
                e.preventDefault();
                const r = (
                  e.currentTarget as HTMLElement
                ).getBoundingClientRect();
                const pos =
                  e.clientY < r.top + r.height / 2 ? "above" : "below";
                if (drag && (drag.over !== i || drag.pos !== pos))
                  setDrag({ ...drag, over: i, pos });
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (!drag || editor.s.elements[drag.id]?.locked || !ids.includes(drag.id)) return;
                // List is top first; stacking order is bottom first. Dropping above a row
                // puts the layer in front of it, below puts it behind.
                const stack = ids.indexOf(id);
                let target = drag.pos === "above" ? stack + 1 : stack;
                if (ids.indexOf(drag.id) < target) target -= 1;
                editor.doc.undo.stopCapturing();
                editor.doc.setPageOrderForElement(drag.id, Math.max(0, target));
                setDrag(null);
              }}
              onDragEnd={() => setDrag(null)}
              onClick={(e) =>
                editor.select([id], {
                  additive: e.shiftKey,
                  expandGroups: false,
                })
              }
              onDoubleClick={e => { if (!el.locked && !(e.target as HTMLElement).closest("button")) setRenaming(id) }}
            >
              <span className="thumb">
                <svg
                  viewBox={`${el.x - 4} ${el.y - 4} ${el.w + 8} ${el.h + 8}`}
                  width="30"
                  height="30"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <ElementView el={{ ...el, hidden: false, anim: null }} />
                </svg>
              </span>
              {renaming === id ? (
                <input
                  aria-label="Tên lớp"
                  autoFocus
                  onClick={e=>e.stopPropagation()}
                  className="num"
                  style={{ flex: 1, width: "auto" }}
                  defaultValue={describe(el)}
                  onBlur={(e) => {
                    if (e.currentTarget.dataset.cancel) return;
                    editor.update(id, {
                      name: e.target.value.trim() || undefined,
                    });
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => {
                    e.stopPropagation();
                    if (e.key === "Enter")
                      (e.target as HTMLInputElement).blur();
                    if (e.key === "Escape") { e.currentTarget.dataset.cancel = "1"; setRenaming(null); }
                  }}
                />
              ) : (
                <span
                  className="name"
                  title={describe(el)}
                  style={{ opacity: el.hidden ? 0.45 : 1 }}
                >
                  {describe(el)}
                  {el.groupId ? <span className="muted"> · nhóm</span> : null}
                  {el.hidden ? <span className="muted"> · ẩn</span> : null}
                </span>
              )}
              <button
                className={`icon-btn ${el.locked ? "is-on" : ""}`}
                title={el.locked ? "Mở khóa lớp" : "Khóa lớp"}
                onClick={(e) => {
                  e.stopPropagation();
                  editor.update(id, { locked: !el.locked });
                }}
              >
                <Icon name={el.locked ? "lock" : "unlock"} size={14} />
              </button>
              <button
                className={`icon-btn ${el.hidden ? "is-on" : ""}`}
                title={el.hidden ? "Hiện lớp" : "Ẩn lớp"}
                onClick={(e) => {
                  e.stopPropagation();
                  editor.update(id, { hidden: !el.hidden });
                }}
              >
                <Icon name={el.hidden ? "eye-off" : "eye"} size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </RenderContext.Provider>
  );
}
