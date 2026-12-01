// Colour themes a student can choose. Every theme is the same design in a different palette:
// the layout, shapes and type never change, only the colour tokens in styles.css.
// The colours listed here draw the picker's previews. A test checks they match the stylesheet.

export type ThemeId =
  | 'trail' | 'ocean' | 'forest' | 'berry' | 'sunrise' | 'candy' | 'unicorn' | 'hero' | 'robot'
  | 'night' | 'space' | 'arcade';

export interface Theme {
  id: ThemeId;
  name: string;
  blurb: string;
  /** Dark themes put light text on a dark page. */
  dark: boolean;
  /** Preview colours: page, card, text, main button, highlight. */
  preview: { paper: string; card: string; ink: string; primary: string; highlight: string };
}

export const THEMES: Theme[] = [
  { id: 'trail', name: 'Trail', blurb: 'Warm paper, orange and yellow', dark: false, preview: { paper: '#fff8ea', card: '#fffdf8', ink: '#1c2541', primary: '#ff7a2f', highlight: '#ffd23f' } },
  { id: 'ocean', name: 'Ocean', blurb: 'Cool blues and sea green', dark: false, preview: { paper: '#eaf8ff', card: '#fbfeff', ink: '#0b2545', primary: '#4cc9f0', highlight: '#7ae7c7' } },
  { id: 'forest', name: 'Forest', blurb: 'Leaf green and gold', dark: false, preview: { paper: '#f1f8e8', card: '#fcfff7', ink: '#173b2f', primary: '#7bd389', highlight: '#ffd23f' } },
  { id: 'berry', name: 'Berry', blurb: 'Pink and lilac', dark: false, preview: { paper: '#fff1f7', card: '#fffbfd', ink: '#3b1c4a', primary: '#ff7eb6', highlight: '#d0b3ff' } },
  { id: 'sunrise', name: 'Sunrise', blurb: 'Peach, coral and gold', dark: false, preview: { paper: '#fff4ec', card: '#fffcf9', ink: '#3a1f3d', primary: '#ff8f70', highlight: '#ffc857' } },
  { id: 'candy', name: 'Cotton candy', blurb: 'Bubblegum pink and sky blue', dark: false, preview: { paper: '#eef8ff', card: '#fbfdff', ink: '#2b2a5c', primary: '#ff8dc7', highlight: '#8fd8ff' } },
  { id: 'unicorn', name: 'Unicorn', blurb: 'Lilac, aqua and pink', dark: false, preview: { paper: '#f7f0ff', card: '#fefcff', ink: '#37215e', primary: '#b78cff', highlight: '#7ee8e0' } },
  { id: 'hero', name: 'Superhero', blurb: 'Bold red, blue and gold', dark: false, preview: { paper: '#f1f5ff', card: '#fdfeff', ink: '#14213d', primary: '#ff6b6b', highlight: '#ffd23f' } },
  { id: 'robot', name: 'Robot lab', blurb: 'Steel grey, electric blue and yellow', dark: false, preview: { paper: '#eef1f5', card: '#fbfcfd', ink: '#1f2a37', primary: '#6ea8ff', highlight: '#ffd84d' } },
  { id: 'night', name: 'Night hike', blurb: 'Dark, easy on the eyes', dark: true, preview: { paper: '#141a2e', card: '#1e2541', ink: '#f3ecdc', primary: '#ff7a2f', highlight: '#ffd23f' } },
  { id: 'space', name: 'Outer space', blurb: 'Deep blue with comet cyan and star yellow', dark: true, preview: { paper: '#0d1030', card: '#181c4a', ink: '#eef0ff', primary: '#5ce1e6', highlight: '#ffe066' } },
  { id: 'arcade', name: 'Arcade', blurb: 'Dark with neon pink and lime', dark: true, preview: { paper: '#120a1f', card: '#1f1336', ink: '#f6eeff', primary: '#ff5fd2', highlight: '#b8ff5c' } },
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
