/* Bright midday color system for the Oligarchy diorama. */

export const C = {
  skyTop: '#BFE9FF',
  skyMid: '#E4F6FF',
  skyBottom: '#FFF4DE',
  white: '#FFFFFF',
  cream: '#FCFAF5',
  concrete: '#F7F2E8',
  concreteShade: '#E9E1D3',
  road: '#D9D7D1',
  roadEdge: '#C9C8C3',
  roadLine: '#FFFFFF',
  lineYellow: '#FFD15C',
  soilTop: '#F2DDBB',
  soilMid: '#E4C594',
  soilLow: '#C9A472',
  soilDeep: '#B58F60',

  grassLight: '#C5ED9F',
  grass: '#AEE38C',
  grassMid: '#9BDA82',
  grassDark: '#83CC76',
  treeDeep: '#56B667',
  treeMid: '#74C977',
  treeLight: '#A7E28E',
  treeHighlight: '#D4F4B0',

  water: '#5FD9F2',
  waterLight: '#9AEBFA',
  waterDeep: '#2FBEE3',
  waterDark: '#1D9CC4',

  ink: '#23313F',
  inkSoft: '#536679',
  muted: '#8493A2',
  shadow: 'rgba(57, 92, 116, 0.20)',
  shadowDeep: 'rgba(57, 92, 116, 0.28)',
  edge: 'rgba(35, 60, 80, 0.14)',

  gold: '#FFC83D',
  goldDeep: '#F2A922',
  amber: '#FF9F2E',
  orange: '#FF9A57',
  coral: '#FF8066',
  coralSoft: '#FFB199',
  aqua: '#36C5E8',
  aquaSoft: '#8BE5F6',
  mint: '#4FD1A1',
  mintDeep: '#2BB583',
  blue: '#3F8CFF',
  blueSoft: '#9BC6FF',
  indigo: '#5B6CFF',
  indigoSoft: '#AAB2FF',
  violet: '#8B6CFF',
  violetSoft: '#C4B4FF',
  magenta: '#E45BFF',
  ruby: '#EE5D6C',
  leaf: '#56C271',
  teal: '#16C3B4',
  metal: '#D7E0E6',
  metalDark: '#B8C5CE',
  metalLight: '#EEF3F6',
  steel: '#9FB0BC',
  warmWall: '#FFF7EC',
  coolWall: '#F2F8FB',
  glass: '#9FE3F7',
  glassDeep: '#5BC5E8',
  glassHighlight: '#E4FAFF',
  hazard: '#FFD15C',
  red: '#F05D5E',
  brightRed: '#E85252',
  whiteSoft: '#F5F9FB',
  solar: '#3F8BE8',
  solarLight: '#7CC0FF',
  solarDeep: '#2F6FCC',
} as const;

export type RGB = { r: number; g: number; b: number };

const hexCache = new Map<string, RGB>();

export function hexToRgb(hex: string): RGB {
  const cached = hexCache.get(hex);
  if (cached) return cached;
  const input = hex.trim();
  // Accept rgb()/rgba() as well as hex so shared helpers stay safe when a
  // caller passes a translucent color into shade(), mix() or alpha().
  const fn = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i.exec(input);
  if (fn) {
    const rgb = {
      r: Math.max(0, Math.min(255, Math.round(Number(fn[1])))),
      g: Math.max(0, Math.min(255, Math.round(Number(fn[2])))),
      b: Math.max(0, Math.min(255, Math.round(Number(fn[3])))),
    };
    hexCache.set(hex, rgb);
    return rgb;
  }
  let h = input.replace('#', '');
  if (h.length === 3) h = h.split('').map((ch) => ch + ch).join('');
  const num = parseInt(h, 16);
  const rgb = Number.isFinite(num)
    ? { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 }
    : { r: 0, g: 0, b: 0 };
  hexCache.set(hex, rgb);
  return rgb;
}

export function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`;
}

/** Mix a color toward another. t=0 returns a, t=1 returns b. */
export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex(A.r + (B.r - A.r) * t, A.g + (B.g - A.g) * t, A.b + (B.b - A.b) * t);
}

/** Positive t lightens toward white, negative darkens toward a deep blue-slate (never black). */
export function shade(hex: string, t: number): string {
  if (t >= 0) return mix(hex, '#FFFFFF', t);
  return mix(hex, '#253C52', -t);
}

export function alpha(hex: string, a: number): string {
  const c = hexToRgb(hex);
  return `rgba(${c.r}, ${c.g}, ${c.b}, ${a})`;
}

export function zoneTint(zone: string): { pad: string; accent: string; soft: string } {
  switch (zone) {
    case 'power':
      return { pad: '#F4E8CC', accent: C.gold, soft: '#FFF3D2' };
    case 'cooling':
      return { pad: '#DFF6F9', accent: C.aqua, soft: '#EAFBFC' };
    case 'compute':
      return { pad: '#F6F4EE', accent: C.amber, soft: '#FBF9F4' };
    case 'network':
      return { pad: '#EEEBFE', accent: C.indigo, soft: '#F5F3FF' };
    case 'operations':
      return { pad: '#FBF1E9', accent: C.coral, soft: '#FFF6EF' };
    case 'community':
      return { pad: '#FFF0E2', accent: C.orange, soft: '#FFF6EC' };
    case 'landscape':
      return { pad: '#D9F1C0', accent: C.leaf, soft: '#E7F7D5' };
    default:
      return { pad: '#F5F1E8', accent: C.gold, soft: '#FBF8F2' };
  }
}
