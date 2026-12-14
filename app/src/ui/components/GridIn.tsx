// The typed-answer field for grid-in questions.
// A phone's number pad has digits and a decimal point only: no minus sign and no fraction bar.
// Both get a key of their own beside the field, so every answer can be entered on any device.
import { useRef, type ReactNode } from 'react';

interface Props {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  error: string;
  onChange: (value: string) => void;
  onEnter: () => void;
  children?: ReactNode;
}

export function GridIn({ id, label, value, disabled, error, onChange, onEnter, children }: Props) {
  const field = useRef<HTMLInputElement>(null);
  const negative = /^\s*[-−–]/.test(value);
  // After a key is pressed the field takes the focus back, so a phone keeps its number pad open.
  const put = (next: string) => { onChange(next); field.current?.focus(); };
  return (
    <div className="spr">
      <label htmlFor={id}>{label}</label>
      <div className="spr-row">
        <input ref={field} id={id} inputMode="decimal" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
          value={value} disabled={disabled} maxLength={7} placeholder="e.g. 14, 2.5, 3/4, -7"
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !disabled) onEnter(); }} />
        <button type="button" className="secondary spr-key" disabled={disabled} aria-pressed={negative} aria-label={negative ? 'Remove the minus sign' : 'Make the answer negative'}
          onClick={() => put(negative ? value.replace(/^\s*[-−–]\s*/, '') : `-${value.trim()}`)}>+/−</button>
        <button type="button" className="secondary spr-key" disabled={disabled || value.includes('/')} aria-label="Add a fraction bar"
          onClick={() => put(`${value.trim()}/`)}>/</button>
      </div>
      {error && <div className="err" role="alert">{error}</div>}
      {children}
    </div>
  );
}
