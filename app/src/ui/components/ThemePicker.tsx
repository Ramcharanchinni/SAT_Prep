import type { CSSProperties } from 'react';
import { normalizeTheme, THEMES } from '../../core/themes';
import { useApp } from '../store';
import { Icon } from './Icon';

/** A row of small previews. Choosing one changes the whole app at once and is saved with the student's settings. */
export function ThemePicker() {
  const { state, update } = useApp();
  const current = normalizeTheme(state.settings.theme);
  return (
    <div className="theme-picker" role="radiogroup" aria-label="Colour theme">
      {THEMES.map((t) => {
        const on = t.id === current;
        const vars = { '--p-paper': t.preview.paper, '--p-card': t.preview.card, '--p-ink': t.preview.ink, '--p-primary': t.preview.primary, '--p-highlight': t.preview.highlight } as CSSProperties;
        return (
          <button key={t.id} type="button" role="radio" aria-checked={on} className={`theme-swatch ${on ? 'on' : ''}`} style={vars}
            onClick={() => update((s) => ({ ...s, settings: { ...s.settings, theme: t.id } }))}>
            <span className="swatch-art" aria-hidden="true">
              <span className="swatch-card"><span className="swatch-line" /><span className="swatch-line short" /></span>
              <span className="swatch-dots"><i className="a" /><i className="b" /></span>
            </span>
            <span className="swatch-name">{on && <Icon name="check" size={14} />} {t.name}</span>
            <span className="swatch-blurb">{t.blurb}</span>
          </button>
        );
      })}
    </div>
  );
}
