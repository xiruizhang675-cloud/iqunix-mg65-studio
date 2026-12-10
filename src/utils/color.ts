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

/** Restrained monochromatic / analogous Morandi colors for UI profile tags */
export const MORANDI_PROFILE_COLORS = [
  '#996152', // 莫兰迪陶土
  '#B08272', // 柔雾赤陶
  '#8C7B6E', // 暖砾石褐
  '#6E7D70', // 鼠尾草灰绿
  '#6E7C85', // 雾霾蓝灰
  '#82737D', // 烟熏藕紫
];
