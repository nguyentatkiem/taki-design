import { useMemo, useState } from 'react';
import type { Element } from '../doc/types';
import { useEditor } from '../editor/Editor';
import { useDoc } from '../editor/hooks';
import { checkDesign, type Issue, type IssueKind } from '../tools/check';
import { Icon } from '../ui/icons';
import { Section } from './controls';

const GROUPS: { kind: IssueKind; title: string; icon: string }[] = [
  { kind: 'contrast', title: 'Độ tương phản thấp', icon: 'eye' },
  { kind: 'tiny', title: 'Chữ quá nhỏ', icon: 'text' },
  { kind: 'soft', title: 'Ảnh có thể mờ', icon: 'image' },
  { kind: 'alt', title: 'Mô tả ảnh và video', icon: 'comment' },
  { kind: 'offpage', title: 'Nằm ngoài trang', icon: 'page' },
  { kind: 'empty', title: 'Lớp chữ trống', icon: 'text' },
];

// A design check: everything it finds is one click from the element, and
// the obvious fixes are one more click.
export default function CheckPanel() {
  const editor = useEditor();
  const snap = useDoc((s) => s);
  const issues = useMemo(() => checkDesign(snap, (id) => editor.doc.getAsset(id)), [snap, editor]);
  const order = snap.pageOrder;

  const show = (i: Issue) => {
    editor.ui.set({ activePageId: i.pageId });
    editor.select([i.id], { expandGroups: false });
  };
  const fix = (i: Issue) => {
    if (!i.fix) return;
    if ('remove' in i.fix) editor.doc.deleteElements([i.id]);
    else editor.update(i.id, i.fix.patch);
  };
  const fixAll = () => {
    editor.doc.undo.stopCapturing();
    editor.doc.transact(() => {
      for (const i of issues) if (i.fix && i.severity === 'fix') fix(i);
    });
  };
  const fixable = issues.filter((i) => i.fix && i.severity === 'fix').length;

  if (!issues.length)
    return (
      <div className="empty">
        <h4>Chưa phát hiện vấn đề</h4>
        <span className="hint">Đã kiểm tra các trang đang hiện.</span>
      </div>
    );

  return (
    <>
      <div className="row-between" style={{ marginBottom: 6 }}>
        <span className="label" style={{ margin: 0 }}>
          {issues.length} điểm cần xem
        </span>
        {fixable ? (
          <button className="btn btn-sm btn-ink" onClick={fixAll}>
            <Icon name="wand" size={14} /> Sửa nhanh {fixable} mục
          </button>
        ) : null}
      </div>
      {GROUPS.map((g) => {
        const list = issues.filter((i) => i.kind === g.kind);
        if (!list.length) return null;
        return (
          <Section key={g.kind} title={`${g.title} · ${list.length}`}>
            <div className="issues">
              {list.map((i) => (
                <IssueRow key={i.kind + i.id} issue={i} page={order.indexOf(i.pageId) + 1} onShow={() => show(i)} onFix={() => fix(i)} />
              ))}
            </div>
          </Section>
        );
      })}
    </>
  );
}

function IssueRow({ issue, page, onShow, onFix }: { issue: Issue; page: number; onShow: () => void; onFix: () => void }) {
  const editor = useEditor();
  const [alt, setAlt] = useState('');
  return (
    <div className={`issue is-${issue.severity}`}>
      <button className="issue-text" onClick={onShow} title="Chọn lớp trên trang">
        <span className="issue-page">Tr. {page}</span>
        {issue.text}
      </button>
      {issue.kind === 'alt' ? (
        <div className="field" style={{ height: 32, marginTop: 6 }}>
          <input
            aria-label="Mô tả thay thế" placeholder="Nhập mô tả rồi nhấn Enter"
            value={alt}
            onChange={(e) => setAlt(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' && alt.trim()) editor.update(issue.id, { alt: alt.trim() } as Partial<Element>);
            }}
          />
        </div>
      ) : issue.fix ? (
        <button className="btn btn-sm btn-outline" style={{ marginTop: 6 }} onClick={onFix}>
          {issue.fix.label}
        </button>
      ) : null}
    </div>
  );
}
