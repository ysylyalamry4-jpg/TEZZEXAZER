import type { ThreadColor } from '../types/embroidery';

/** Standard Brother / PEC thread palette (subset of key indices 1..64) */
export const PEC_PALETTE: ThreadColor[] = [
  { hex: '#000000', name: 'Black', brand: 'Brother', code: '900' },
  { hex: '#1A0A94', name: 'Prussian Blue', brand: 'Brother', code: '405' },
  { hex: '#0F75FF', name: 'Blue', brand: 'Brother', code: '406' },
  { hex: '#00934C', name: 'Teal Green', brand: 'Brother', code: '517' },
  { hex: '#BABDF7', name: 'Cornflower Blue', brand: 'Brother', code: '415' },
  { hex: '#EC0000', name: 'Red', brand: 'Brother', code: '800' },
  { hex: '#E4995A', name: 'Reddish Brown', brand: 'Brother', code: '333' },
  { hex: '#CC48AB', name: 'Magenta', brand: 'Brother', code: '614' },
  { hex: '#FDC4FA', name: 'Light Lilac', brand: 'Brother', code: '620' },
  { hex: '#DD84CD', name: 'Lilac', brand: 'Brother', code: '607' },
  { hex: '#6BA7C7', name: 'Sky Blue', brand: 'Brother', code: '419' },
  { hex: '#E4A945', name: 'Warm Gold', brand: 'Brother', code: '205' },
  { hex: '#FFBD42', name: 'Yellow', brand: 'Brother', code: '202' },
  { hex: '#FFE600', name: 'Lemon Yellow', brand: 'Brother', code: '206' },
  { hex: '#6CD900', name: 'Lime Green', brand: 'Brother', code: '513' },
  { hex: '#C1A941', name: 'Brass', brand: 'Brother', code: '214' },
  { hex: '#B5AD97', name: 'Warm Gray', brand: 'Brother', code: '019' },
  { hex: '#BA9C5F', name: 'Linen Gold', brand: 'Brother', code: '339' },
  { hex: '#FAF59B', name: 'Cream Yellow', brand: 'Brother', code: '209' },
  { hex: '#808080', name: 'Slate Gray', brand: 'Brother', code: '707' },
  { hex: '#001CDF', name: 'Royal Blue', brand: 'Brother', code: '420' },
  { hex: '#DF00B8', name: 'Dark Fuchsia', brand: 'Brother', code: '612' },
  { hex: '#626262', name: 'Charcoal Gray', brand: 'Brother', code: '704' },
  { hex: '#69260D', name: 'Dark Brown', brand: 'Brother', code: '323' },
  { hex: '#FF0060', name: 'Crimson Pink', brand: 'Brother', code: '808' },
  { hex: '#BF8200', name: 'Amber Gold', brand: 'Brother', code: '208' },
  { hex: '#F39178', name: 'Coral Salmon', brand: 'Brother', code: '807' },
  { hex: '#FF6805', name: 'Tangerine', brand: 'Brother', code: '208' },
  { hex: '#F0F0F0', name: 'Off White', brand: 'Brother', code: '001' },
  { hex: '#C832CD', name: 'Orchid', brand: 'Brother', code: '613' },
  { hex: '#B0BF9B', name: 'Sage Mist', brand: 'Brother', code: '542' },
  { hex: '#65BFBF', name: 'Dusty Aqua', brand: 'Brother', code: '502' },
  { hex: '#CD1C1C', name: 'Deep Red', brand: 'Brother', code: '817' },
  { hex: '#00E700', name: 'Emerald', brand: 'Brother', code: '507' },
  { hex: '#008000', name: 'Forest Green', brand: 'Brother', code: '509' },
  { hex: '#000080', name: 'Midnight Navy', brand: 'Brother', code: '405' },
  { hex: '#8B4513', name: 'Saddle Brown', brand: 'Brother', code: '307' },
  { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'FilAtelier', code: '1134' },
  { hex: '#334155', name: 'Iron Slate', brand: 'FilAtelier', code: '1041' },
  { hex: '#64748B', name: 'Steel Blue', brand: 'FilAtelier', code: '1243' },
  { hex: '#94A3B8', name: 'Silver Thread', brand: 'FilAtelier', code: '1011' },
  { hex: '#4F6F52', name: 'Olive Sage', brand: 'FilAtelier', code: '1251' },
  { hex: '#739072', name: 'Eucalyptus', brand: 'FilAtelier', code: '1252' },
  { hex: '#27272A', name: 'Charcoal Ink', brand: 'FilAtelier', code: '1005' },
  { hex: '#D4D4D8', name: 'Pearl White', brand: 'FilAtelier', code: '1002' },
  { hex: '#B45309', name: 'Ochre Bronze', brand: 'FilAtelier', code: '1065' },
  { hex: '#991B1B', name: 'Garnet Red', brand: 'FilAtelier', code: '1147' },
  { hex: '#1E40AF', name: 'Cobalt Thread', brand: 'FilAtelier', code: '1076' },
];

/** Curated swatch palette shown inside the thread color picker */
export const ATELIER_THREAD_SWATCHES: ThreadColor[] = [
  { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' },
  { hex: '#1E40AF', name: 'Cobalt Blue', brand: 'Madeira', code: '1076' },
  { hex: '#0F172A', name: 'Midnight Navy', brand: 'Madeira', code: '1242' },
  { hex: '#475569', name: 'Steel Slate', brand: 'Madeira', code: '1041' },
  { hex: '#94A3B8', name: 'Silver Mist', brand: 'Madeira', code: '1011' },
  { hex: '#4F6F52', name: 'Olive Sage', brand: 'Madeira', code: '1251' },
  { hex: '#739072', name: 'Eucalyptus', brand: 'Madeira', code: '1252' },
  { hex: '#18181B', name: 'Charcoal Black', brand: 'Madeira', code: '1000' },
  { hex: '#52525B', name: 'Graphite', brand: 'Madeira', code: '1012' },
  { hex: '#E4E4E7', name: 'Pearl White', brand: 'Madeira', code: '1001' },
  { hex: '#991B1B', name: 'Garnet Crimson', brand: 'Madeira', code: '1147' },
  { hex: '#B45309', name: 'Antique Gold', brand: 'Madeira', code: '1024' },
  { hex: '#D97706', name: 'Ochre Amber', brand: 'Madeira', code: '1025' },
  { hex: '#0F766E', name: 'Deep Teal', brand: 'Madeira', code: '1095' },
  { hex: '#3B82F6', name: 'Delft Blue', brand: 'Madeira', code: '1133' },
  { hex: '#6D28D9', name: 'Plum Indigo', brand: 'Madeira', code: '1122' },
];

export const DEFAULT_DST_PALETTE: ThreadColor[] = [
  { hex: '#1E3A8A', name: 'Deep Indigo', brand: 'Madeira', code: '1134' },
  { hex: '#4F6F52', name: 'Olive Sage', brand: 'Madeira', code: '1251' },
  { hex: '#334155', name: 'Iron Slate', brand: 'Madeira', code: '1041' },
  { hex: '#94A3B8', name: 'Silver Thread', brand: 'Madeira', code: '1011' },
  { hex: '#B45309', name: 'Antique Gold', brand: 'Madeira', code: '1024' },
  { hex: '#991B1B', name: 'Garnet Red', brand: 'Madeira', code: '1147' },
  { hex: '#0F766E', name: 'Deep Teal', brand: 'Madeira', code: '1095' },
  { hex: '#18181B', name: 'Charcoal', brand: 'Madeira', code: '1000' },
];

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full || '1e3a8a', 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function findNearestPaletteIndex(hex: string, palette: ThreadColor[] = PEC_PALETTE): number {
  const [r1, g1, b1] = hexToRgb(hex);
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const [r2, g2, b2] = hexToRgb(palette[i].hex);
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    const dist = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function getDefaultColorForIndex(index: number): ThreadColor {
  return { ...DEFAULT_DST_PALETTE[index % DEFAULT_DST_PALETTE.length] };
}
