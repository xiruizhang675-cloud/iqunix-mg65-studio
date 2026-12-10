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

/** Curated lighting color presets for hardware RGB control */
export const LIGHTING_SWATCHES = [
  { name: '暖白光', hex: '#FFF2DC', hue: 26, sat: 42 },
  { name: '月光白', hex: '#F4F7FF', hue: 158, sat: 16 },
  { name: '松霜绿', hex: '#7DC99F', hue: 104, sat: 110 },
  { name: '冰雾蓝', hex: '#7CC6E8', hue: 141, sat: 120 },
  { name: '暮光琥珀', hex: '#F5A65B', hue: 21, sat: 175 },
  { name: '落日珊瑚', hex: '#F0715B', hue: 6, sat: 170 },
  { name: '薰衣草紫', hex: '#A794E8', hue: 180, sat: 110 },
  { name: '绯樱粉', hex: '#EE95B4', hue: 240, sat: 110 },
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
