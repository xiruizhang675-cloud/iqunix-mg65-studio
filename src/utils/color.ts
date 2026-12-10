/**
 * Convert QMK/VIA 8-bit HSV (h: 0..255, s: 0..255, v: 0..255) to RGB / CSS hex
 */
export function qmkHsvToRgb(h: number, s: number, v = 255): { r: number; g: number; b: number } {
  const hf = ((((h % 256) + 256) % 256) / 255) * 360;
  const sf = Math.max(0, Math.min(255, s)) / 255;
  const vf = Math.max(0, Math.min(255, v)) / 255;

  const c = vf * sf;
  const x = c * (1 - Math.abs(((hf / 60) % 2) - 1));
  const m = vf - c;

  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hf < 60) [rp, gp, bp] = [c, x, 0];
  else if (hf < 120) [rp, gp, bp] = [x, c, 0];
  else if (hf < 180) [rp, gp, bp] = [0, c, x];
  else if (hf < 240) [rp, gp, bp] = [0, x, c];
  else if (hf < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];

  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
  };
}

export function qmkHsvToHex(h: number, s: number, v = 255): string {
  const { r, g, b } = qmkHsvToRgb(h, s, v);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function hexToQmkHsv(hex: string): { hue: number; saturation: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  return {
    hue: Math.round((h / 360) * 255) & 0xff,
    saturation: Math.round(s * 255),
  };
}

/** High-distinction hardware RGB presets tuned for physical LED matrices */
export const LIGHTING_SWATCHES = [
  { name: '正红', hex: '#FF2A2A', hue: 0, sat: 255 },
  { name: '炽橙', hex: '#FF7B1A', hue: 18, sat: 255 },
  { name: '琥珀黄', hex: '#FFD01A', hue: 36, sat: 255 },
  { name: '翠绿', hex: '#22E04B', hue: 85, sat: 255 },
  { name: '湖蓝', hex: '#1AE5E5', hue: 128, sat: 255 },
  { name: '深宝蓝', hex: '#2E6BFF', hue: 168, sat: 255 },
  { name: '霓虹紫', hex: '#B833FF', hue: 205, sat: 255 },
  { name: '纯净白', hex: '#FFFFFF', hue: 0, sat: 0 },
];

/** Restrained monochromatic / analogous Morandi colors for UI profile tags */
export const MORANDI_PROFILE_COLORS = [
  '#996152', // 莫兰迪陶土
  '#B08272', // 柔雾赤陶
  '#8C7B6E', // 暖砾石褐
  '#6E7D70', // 鼠尾草灰绿
  '#6E7C85', // 雾霾蓝灰
  '#82737D', // 烟熏藕紫
];
