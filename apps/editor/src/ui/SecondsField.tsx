import { useEffect, useState } from 'react';

export function SecondsField({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max?: number; onChange: (seconds: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const commit = () => {
    const number = draft.trim() ? Number(draft) : NaN;
    const next = Number.isFinite(number) ? Math.max(min, Math.min(max ?? Infinity, number)) : value;
    setDraft(String(next));
    if (next !== value) onChange(next);
  };
  return <label className="seconds-field">{label}
    <input type="number" value={draft} min={min} max={max} step="0.1" onChange={e => setDraft(e.target.value)}
      onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  </label>;
}
