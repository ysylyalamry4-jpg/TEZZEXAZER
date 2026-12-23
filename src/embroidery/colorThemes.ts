import type { ColorThemeId, EmbroideryDesign, ThreadColor } from '../types/embroidery';

export interface ColorThemeOption {
  id: ColorThemeId;
  label: string;
  swatches: string[];
}

export const COLOR_THEME_OPTIONS: ColorThemeOption[] = [
  { id: 'classic', label: 'Classic', swatches: ['#1E3A8A', '#854D0E', '#18181B'] },
  { id: 'terracotta', label: 'Terracotta', swatches: ['#9A3412', '#C2410C', '#78350F'] },
  { id: 'ocean', label: 'Ocean', swatches: ['#0F766E', '#0369A1', '#1E3A8A'] },
  { id: 'sage', label: 'Sage', swatches: ['#3F6212', '#4D7C0F', '#14532D'] },
  { id: 'midnight', label: 'Midnight', swatches: ['#1E1B4B', '#3730A3', '#0F172A'] },
  { id: 'rose', label: 'Dusty Rose', swatches: ['#9D174D', '#BE123C', '#581C87'] },
];

const THEME_PALETTES: Record<Exclude<ColorThemeId, 'classic'>, ThreadColor[]> = {
  terracotta: [
    { hex: '#9A3412', name: 'Terracotta Clay', brand: 'Madeira', code: '1126' },
    { hex: '#D97706', name: 'Warm Ochre', brand: 'Madeira', code: '1024' },
    { hex: '#57534E', name: 'Raw Linen', brand: 'Madeira', code: '1138' },
  ],
  ocean: [
    { hex: '#0F766E', name: 'Deep Teal', brand: 'Madeira', code: '1175' },
    { hex: '#0369A1', name: 'Aegean Blue', brand: 'Madeira', code: '1076' },
    { hex: '#1E293B', name: 'Slate Navy', brand: 'Madeira', code: '1043' },
  ],
  sage: [
    { hex: '#3F6212', name: 'Olive Leaf', brand: 'Madeira', code: '1102' },
    { hex: '#65A30D', name: 'Moss Sprout', brand: 'Madeira', code: '1049' },
    { hex: '#1F2937', name: 'Charcoal Stem', brand: 'Madeira', code: '1000' },
  ],
  midnight: [
    { hex: '#1E1B4B', name: 'Indigo Ink', brand: 'Madeira', code: '1166' },
    { hex: '#4338CA', name: 'Cobalt Thread', brand: 'Madeira', code: '1077' },
    { hex: '#B45309', name: 'Antique Gold', brand: 'Madeira', code: '1025' },
  ],
  rose: [
    { hex: '#9D174D', name: 'Mulberry Rose', brand: 'Madeira', code: '1187' },
    { hex: '#BE123C', name: 'Crimson Petal', brand: 'Madeira', code: '1037' },
    { hex: '#44403C', name: 'Espresso Bark', brand: 'Madeira', code: '1058' },
  ],
};

export function applyColorThemeToDesign(
  base: EmbroideryDesign,
  theme: ColorThemeId
): EmbroideryDesign {
  if (theme === 'classic') return base;
  const palette = THEME_PALETTES[theme];
  const nextColors = base.colors.map((_, idx) => ({
    ...palette[idx % palette.length],
  }));
  return {
    ...base,
    colors: nextColors,
    stitches: base.stitches.map((s) => ({ ...s })),
    bounds: { ...base.bounds },
  };
}
