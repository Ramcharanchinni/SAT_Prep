// Colour themes a student can choose. Every theme is the same field-guide design
// (paper, ink outlines, flat colour, hard shadows) in a different palette.
// The colours listed here are only for the picker's preview; the real rules live in styles.css.

export type ThemeId = 'trail' | 'ocean' | 'forest' | 'berry' | 'sunrise' | 'night';

export interface Theme {
  id: ThemeId;
  name: string;
  blurb: string;
  /** Preview colours: page, card, outline, main button, highlight. */
  preview: { paper: string; card: string; ink: string; primary: string; highlight: string };
}

export const THEMES: Theme[] = [
  { id: 'trail', name: 'Trail', blurb: 'Warm paper, orange and yellow', preview: { paper: '#fff8ea', card: '#fffdf8', ink: '#1c2541', primary: '#ff7a2f', highlight: '#ffd23f' } },
  { id: 'ocean', name: 'Ocean', blurb: 'Cool blues and sea green', preview: { paper: '#eaf8ff', card: '#fbfeff', ink: '#0b2545', primary: '#4cc9f0', highlight: '#7ae7c7' } },
  { id: 'forest', name: 'Forest', blurb: 'Leaf green and gold', preview: { paper: '#f1f8e8', card: '#fcfff7', ink: '#173b2f', primary: '#7bd389', highlight: '#ffd23f' } },
  { id: 'berry', name: 'Berry', blurb: 'Pink and lilac', preview: { paper: '#fff1f7', card: '#fffbfd', ink: '#3b1c4a', primary: '#ff7eb6', highlight: '#d0b3ff' } },
  { id: 'sunrise', name: 'Sunrise', blurb: 'Peach, coral and violet', preview: { paper: '#fff4ec', card: '#fffcf9', ink: '#3a1f3d', primary: '#ff8f70', highlight: '#ffc857' } },
  { id: 'night', name: 'Night hike', blurb: 'Dark, easy on the eyes', preview: { paper: '#141a2e', card: '#1e2541', ink: '#f3ecdc', primary: '#ff7a2f', highlight: '#ffd23f' } },
];

export const DEFAULT_THEME: ThemeId = 'trail';

/** Accepts any stored value, including the older 'bright' and 'dark' names, and returns a theme that exists. */
export function normalizeTheme(value: unknown): ThemeId {
  if (value === 'bright') return 'trail';
  if (value === 'dark') return 'night';
  return THEMES.some((t) => t.id === value) ? (value as ThemeId) : DEFAULT_THEME;
}

export function themeById(id: ThemeId): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}
