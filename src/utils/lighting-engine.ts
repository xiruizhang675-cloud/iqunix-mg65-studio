import type { LightingState, MgModelSpec } from '../../shared/types';
import { qmkHsvToRgb } from './color';

export interface RgbColor {
  r: number;
  g: number;
  b: number;
  intensity: number; // 0..1 normalized brightness of this key
}

export interface KeyTrigger {
  x: number;
  y: number;
  keyIndex: number;
  time: number; // seconds
  hue: number;
}

export interface KeyCenter {
  id: string;
  idx: number;
  x: number;
  y: number;
  row: number;
  seed: number;
}

export const REACTIVE_EFFECTS = new Set([7, 8, 9, 17]);

function fract(v: number): number {
  return v - Math.floor(v);
}

const centersCache = new Map<string, KeyCenter[]>();

export function getKeyCenters(model: MgModelSpec): KeyCenter[] {
  const cached = centersCache.get(model.id);
  if (cached) return cached;
  const list: KeyCenter[] = model.allKeys.map((k, idx) => ({
    id: k.id,
    idx,
    x: k.x + k.w / 2,
    y: k.y + k.h / 2,
    row: Math.round(k.y),
    seed: Math.sin((idx + 1) * 12.9898) * 43758.5453,
  }));
  centersCache.set(model.id, list);
  return list;
}

/**
 * Evaluates real-time RGB color for every physical key of the selected MG Series model
 * across all 19 hardware lighting modes at timestamp `timeSec`.
 */
export function computePerKeyFrame(
  model: MgModelSpec,
  lighting: LightingState,
  timeSec: number,
  triggers: KeyTrigger[],
): RgbColor[] {
  const centers = getKeyCenters(model);
  const { effect, brightness, speed, hue, saturation } = lighting;
  const master = Math.max(0, Math.min(9, brightness)) / 9;

  if (effect === 0 || master <= 0.001) {
    return centers.map(() => ({ r: 0, g: 0, b: 0, intensity: 0 }));
  }

  const boardW = model.mainCols + (model.hasProSidebar ? 2.25 : 0);
  const boardH = model.mainRows;
  const cx = model.mainCols / 2;
  const cy = boardH / 2;

  const spd = 0.45 + speed * 0.42;
  const t = timeSec * spd;
  const baseRgb = qmkHsvToRgb(hue, saturation, 255);

  return centers.map((k) => {
    let r = baseRgb.r;
    let g = baseRgb.g;
    let b = baseRgb.b;
    let level = 1.0;

    switch (effect) {
      case 1: {
        // WAVE_MODE: smooth horizontal rainbow sweep
        const h = (k.x / boardW) * 255 - t * 68;
        const c = qmkHsvToRgb(h, Math.max(190, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 2: {
        // COLOUR_CLOUD_MODE: drifting organic 2D chromatic clouds
        const wave =
          Math.sin(k.x * 0.35 + t * 1.1) +
          Math.cos(k.y * 0.7 - t * 0.85) +
          Math.sin((k.x + k.y) * 0.25 + t * 0.6);
        const h = hue + wave * 42 + t * 18;
        const c = qmkHsvToRgb(h, Math.max(175, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        level = 0.72 + 0.28 * Math.sin(k.x * 0.4 - t * 1.3 + k.y);
        break;
      }
      case 3: {
        // VORTEX_MODE: rotating color vortex around keyboard center
        const dx = k.x - cx;
        const dy = (k.y - cy) * 1.7;
        const angle = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);
        const h = (angle / (Math.PI * 2)) * 255 + dist * 12 - t * 80;
        const c = qmkHsvToRgb(h, 230, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 4: {
        // MIX_COLOUR_MODE: unified full-board spectrum fade
        const c = qmkHsvToRgb(t * 36, Math.max(200, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 5: {
        // BREATHE_MODE: smooth cosine breathing in chosen hue
        level = 0.12 + 0.88 * (0.5 - 0.5 * Math.cos(t * 2.1));
        break;
      }
      case 6: {
        // LIGHT_MODE: pure steady backlight
        level = 1.0;
        break;
      }
      case 7: {
        // SLOWLY_OFF_MODE: pressed key illuminates and slowly fades out
        let acc = 0;
        for (const tr of triggers) {
          const age = timeSec - tr.time;
          if (age < 0 || age > 2.2) continue;
          const dist = Math.hypot(k.x - tr.x, k.y - tr.y);
          if (dist < 0.75) {
            acc = Math.max(acc, Math.pow(1 - age / 2.2, 1.8));
          }
        }
        level = acc;
        break;
      }
      case 8: {
        // STONE_MODE: concentric water ripple spreading from pressed key
        let acc = 0;
        let hitHue = hue;
        for (const tr of triggers) {
          const age = timeSec - tr.time;
          if (age < 0 || age > 2.4) continue;
          const dist = Math.hypot(k.x - tr.x, (k.y - tr.y) * 1.25);
          const radius = age * (6.5 + speed * 2.0);
          const band = Math.exp(-Math.pow((dist - radius) * 1.25, 2));
          const fade = Math.max(0, 1 - age / 2.4);
          const val = band * fade;
          if (val > acc) {
            acc = val;
            hitHue = tr.hue;
          }
        }
        const c = qmkHsvToRgb(hitHue, saturation, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        level = acc;
        break;
      }
      case 9: {
        // LASER_MODE: horizontal laser shot along the triggered row
        let acc = 0;
        let hitHue = hue;
        for (const tr of triggers) {
          const age = timeSec - tr.time;
          if (age < 0 || age > 1.5) continue;
          if (Math.abs(k.y - tr.y) > 0.65) continue;
          const distX = Math.abs(k.x - tr.x);
          const beam = age * (14 + speed * 4);
          const pulse = Math.exp(-Math.pow((distX - beam) * 0.9, 2)) * (1 - age / 1.5);
          if (pulse > acc) {
            acc = pulse;
            hitHue = tr.hue;
          }
        }
        const c = qmkHsvToRgb(hitHue, saturation, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        level = acc;
        break;
      }
      case 10: {
        // STARRY_MODE: calm twinkling night stars across random keys
        const phase = fract(k.seed) * Math.PI * 2;
        const rate = 1.4 + fract(k.seed * 3.1) * 2.2;
        const s = Math.sin(t * rate + phase);
        level = s > 0.35 ? Math.pow((s - 0.35) / 0.65, 2.0) : 0.04;
        const c = qmkHsvToRgb(hue + fract(k.seed * 7.3) * 35, saturation, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 11: {
        // FLOWERS_OPEN_MODE: blooming multi-hue floral petals
        const dx = k.x - cx;
        const dy = (k.y - cy) * 1.5;
        const angle = Math.atan2(dy, dx);
        const dist = Math.hypot(dx, dy);
        const petal = 0.5 + 0.5 * Math.sin(angle * 5 + dist * 0.6 - t * 2.4);
        const h = hue + dist * 20 + t * 35;
        const c = qmkHsvToRgb(h, 215, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        level = 0.25 + 0.75 * petal;
        break;
      }
      case 12: {
        // TRAVERSE_MODE: luminous runner weaving across keys sequentially
        const total = centers.length;
        const head = (t * 24) % total;
        let diff = head - k.idx;
        if (diff < 0) diff += total;
        level = diff < 14 ? Math.pow(1 - diff / 14, 1.7) : 0.06;
        const c = qmkHsvToRgb(hue + k.idx * 3.0 + t * 20, Math.max(180, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 13: {
        // WAVE_BAR_MODE: symmetrical oscillating wave bars
        const symX = Math.abs(k.x - cx);
        const barHeight = (boardH / 2) + (boardH / 2 - 0.2) * Math.sin(symX * 0.55 - t * 3.0);
        const fromBottom = boardH - k.y;
        level = fromBottom <= barHeight ? 0.95 : Math.max(0.06, 1 - (fromBottom - barHeight) * 0.75);
        const c = qmkHsvToRgb(hue + symX * 15 + t * 28, Math.max(190, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 14: {
        // METEOR_MODE: diagonal streaking meteors with tails
        const diag = k.x * 0.85 + k.y * 1.1;
        const span = boardW + boardH + 8;
        const pos = (t * 10.5) % span;
        let d = pos - diag;
        if (d < -span / 2) d += span;
        if (d > span / 2) d -= span;
        level = d >= 0 && d < 6.5 ? Math.pow(1 - d / 6.5, 2.0) : 0.05;
        const c = qmkHsvToRgb(hue + diag * 8, saturation, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 15: {
        // RAIN_MODE: vertical raindrops sliding down columns
        const colBucket = Math.floor(k.x);
        const colSeed = fract(Math.sin((colBucket + 1) * 78.233) * 43758.5453);
        const dropY = ((t * (2.6 + colSeed * 2.2) + colSeed * 12) % (boardH + 3.5)) - 1.5;
        const d = dropY - k.y;
        level = d >= 0 && d < 2.6 ? Math.pow(1 - d / 2.6, 1.8) : 0.04;
        const c = qmkHsvToRgb(hue + colBucket * 10 + t * 14, Math.max(160, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      case 16: {
        // SCAN_MODE: radar vertical light bar scanning left <-> right
        const scanX = (0.5 + 0.5 * Math.sin(t * 2.0)) * boardW;
        const dist = Math.abs(k.x - scanX);
        level = Math.max(0.06, Math.exp(-Math.pow(dist * 0.65, 2)));
        break;
      }
      case 17: {
        // TRIGGER_COLOUR_MODE: reactive chromatic burst per key
        let acc = 0;
        let hitHue = hue;
        for (const tr of triggers) {
          const age = timeSec - tr.time;
          if (age < 0 || age > 2.0) continue;
          const dist = Math.hypot(k.x - tr.x, k.y - tr.y);
          if (dist < 1.15) {
            const val = Math.pow(1 - age / 2.0, 1.5) * (1 - dist * 0.45);
            if (val > acc) {
              acc = val;
              hitHue = tr.hue;
            }
          }
        }
        const c = qmkHsvToRgb(hitHue, 235, 255);
        r = c.r;
        g = c.g;
        b = c.b;
        level = acc;
        break;
      }
      case 18: {
        // CENTER_SPREAD_MODE: continuous concentric spectrum radiating from center
        const dist = Math.hypot(k.x - cx, (k.y - cy) * 1.55);
        const h = dist * 20 - t * 72 + hue;
        const c = qmkHsvToRgb(h, Math.max(200, saturation), 255);
        r = c.r;
        g = c.g;
        b = c.b;
        break;
      }
      default:
        break;
    }

    const finalIntensity = Math.max(0, Math.min(1, level * master));
    return {
      r: Math.round(r * finalIntensity),
      g: Math.round(g * finalIntensity),
      b: Math.round(b * finalIntensity),
      intensity: finalIntensity,
    };
  });
}
