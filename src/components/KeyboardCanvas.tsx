import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MG65_KEYS } from '../../shared/mg65-layout';
import { describeKeycode, DOM_CODE_TO_QMK } from '../../shared/keycodes';
import type { EncoderMapping, LightingState, PhysicalKey } from '../../shared/types';
import {
  computePerKeyFrame,
  KEY_CENTERS,
  REACTIVE_EFFECTS,
  type KeyTrigger,
} from '../utils/lighting-engine';

export type SelectedTarget =
  | { type: 'key'; key: PhysicalKey }
  | { type: 'encoder'; direction: 'ccw' | 'cw' }
  | null;

interface KeyboardCanvasProps {
  layerKeymap: number[][] | null;
  encoderMapping: EncoderMapping | null;
  activeLayer?: number;
  selectedTarget?: SelectedTarget;
  onSelectTarget?: (target: SelectedTarget) => void;
  lighting?: LightingState | null;
  /** Only true on the Lighting page: enables 60fps per-key live optical RGB simulation */
  liveLighting?: boolean;
  pressedKeys?: Set<string>;
  testedKeys?: Set<string>;
  unitSize?: number;
}

// Default Layer 0 QMK codes for detecting whether a key is still factory-default or remapped
const FACTORY_L0_CODES: Record<string, number> = {
  '6,14': 0x29, '1,1': 0x1e, '1,2': 0x1f, '1,3': 0x20, '1,4': 0x21, '1,5': 0x22,
  '1,6': 0x23, '1,7': 0x24, '1,8': 0x25, '1,9': 0x26, '1,10': 0x27, '1,11': 0x2d,
  '1,12': 0x2e, '1,13': 0x2a, '1,14': 0x4c, '2,0': 0x2b, '2,1': 0x14, '2,2': 0x1a,
  '2,3': 0x08, '2,4': 0x15, '2,5': 0x17, '2,6': 0x1c, '2,7': 0x18, '2,8': 0x0c,
  '2,9': 0x12, '2,10': 0x13, '2,11': 0x2f, '2,12': 0x30, '2,13': 0x31, '1,15': 0x49,
  '3,0': 0x39, '3,1': 0x04, '3,2': 0x16, '3,3': 0x07, '3,4': 0x09, '3,5': 0x0a,
  '3,6': 0x0b, '3,7': 0x0d, '3,8': 0x0e, '3,9': 0x0f, '3,10': 0x33, '3,11': 0x34,
  '3,13': 0x28, '3,14': 0x4a, '4,0': 0xe1, '4,2': 0x1d, '4,3': 0x1b, '4,4': 0x06,
  '4,5': 0x19, '4,6': 0x05, '4,7': 0x11, '4,8': 0x10, '4,9': 0x36, '4,10': 0x37,
  '4,11': 0x38, '4,13': 0xe5, '4,14': 0x52, '3,15': 0x4d, '5,0': 0xe0, '5,1': 0xe3,
  '5,2': 0xe2, '5,5': 0x2c, '5,9': 0xe6, '7,14': 0x5221, '5,12': 0xe4, '5,13': 0x50,
  '5,14': 0x51, '5,15': 0x4f,
};

// Number row sub-icon hints matching the user's real MG65 keycaps
const NUMBER_ROW_META: Record<string, { top: string; bot: string; sub: string }> = {
  '1,1': { top: '!', bot: '1', sub: '☼' },
  '1,2': { top: '@', bot: '2', sub: '☀' },
  '1,3': { top: '#', bot: '3', sub: '⊞' },
  '1,4': { top: '$', bot: '4', sub: '⌕' },
  '1,5': { top: '%', bot: '5', sub: '🎙' },
  '1,6': { top: '^', bot: '6', sub: '☾' },
  '1,7': { top: '&', bot: '7', sub: '◁◁' },
  '1,8': { top: '*', bot: '8', sub: '▷||' },
  '1,9': { top: '(', bot: '9', sub: '▷▷' },
  '1,10': { top: ')', bot: '0', sub: '🔇' },
  '1,11': { top: '_', bot: '-', sub: '🔈' },
  '1,12': { top: '+', bot: '=', sub: '🔊' },
};

const DUAL_PUNCT_META: Record<string, { top: string; bot: string }> = {
  '2,11': { top: '{', bot: '[' },
  '2,12': { top: '}', bot: ']' },
  '2,13': { top: '|', bot: '\\' },
  '3,10': { top: ':', bot: ';' },
  '3,11': { top: '"', bot: "'" },
  '4,9': { top: '<', bot: ',' },
  '4,10': { top: '>', bot: '.' },
  '4,11': { top: '?', bot: '/' },
};

// Bottom-row and modifier physical legends matching the photo
const PHOTO_MOD_LABELS: Record<string, string> = {
  '6,14': 'ESCAPE',
  '2,0': 'TAB',
  '3,0': 'CAPSLOCK',
  '1,15': 'INS',
  '3,14': 'HOME',
  '3,15': 'END',
  '5,0': 'CTRL',
  '5,1': 'OPT',
  '5,2': 'CMD',
  '5,9': 'CMD',
  '7,14': 'FN',
  '5,12': 'OPT',
};

const X_CLUSTER_DEFS = [
  { id: '0,14', quadrant: 'tl' as const, glyph: '‹', cornerPos: { top: 8, left: 8 } },
  { id: '0,13', quadrant: 'tr' as const, glyph: '›', cornerPos: { top: 8, right: 8 } },
  { id: '0,11', quadrant: 'bl' as const, glyph: '×', cornerPos: { bottom: 8, left: 8 } },
  { id: '0,12', quadrant: 'br' as const, glyph: '○', cornerPos: { bottom: 8, right: 8 } },
];

export const KeyboardCanvas: React.FC<KeyboardCanvasProps> = ({
  layerKeymap,
  encoderMapping,
  activeLayer = 0,
  selectedTarget = null,
  onSelectTarget,
  lighting = null,
  liveLighting = false,
  pressedKeys,
  testedKeys,
  unitSize = 48,
}) => {
  const plateW = 16 * unitSize;
  const plateH = 5 * unitSize;
  const sideWidth = Math.round(unitSize * 2.15);

  const mainKeys = useMemo(
    () =>
      MG65_KEYS.map((key, globalIdx) => ({ key, globalIdx })).filter(
        ({ key }) => key.zone !== 'media',
      ),
    [],
  );

  const xClusterKeys = useMemo(
    () =>
      X_CLUSTER_DEFS.map((def) => {
        const globalIdx = MG65_KEYS.findIndex((k) => k.id === def.id);
        return {
          ...def,
          globalIdx,
          key: MG65_KEYS[globalIdx],
        };
      }),
    [],
  );

  const [hoveredX, setHoveredX] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusBarRef = useRef<HTMLDivElement | null>(null);
  const keycapRefs = useRef<Array<HTMLDivElement | null>>([]);
  const xArmRefs = useRef<Record<string, SVGPathElement | null>>({});
  const lightingRef = useRef<LightingState | null>(lighting);
  const triggersRef = useRef<KeyTrigger[]>([]);
  const hueCounterRef = useRef<number>(12);

  lightingRef.current = lighting;

  const pushTrigger = useCallback((keyIdx: number) => {
    const kc = KEY_CENTERS[keyIdx];
    if (!kc) return;
    const nowSec = performance.now() / 1000;
    hueCounterRef.current = (hueCounterRef.current + 39) % 256;
    triggersRef.current.push({
      x: kc.x,
      y: kc.y,
      keyIndex: keyIdx,
      time: nowSec,
      hue:
        lightingRef.current?.effect === 17
          ? hueCounterRef.current
          : (lightingRef.current?.hue ?? 0),
    });
    if (triggersRef.current.length > 24) {
      triggersRef.current = triggersRef.current.slice(-24);
    }
  }, []);

  // Real physical keystrokes trigger reactive effects during Lighting preview
  useEffect(() => {
    if (!liveLighting) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const qmk = DOM_CODE_TO_QMK[e.code];
      if (!qmk || !layerKeymap) return;
      const idx = MG65_KEYS.findIndex((k) => layerKeymap[k.row]?.[k.col] === qmk);
      if (idx >= 0) pushTrigger(idx);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [liveLighting, layerKeymap, pushTrigger]);

  // 60fps Per-Key Optical RGB Renderer (active ONLY on Lighting page)
  useEffect(() => {
    if (!liveLighting) {
      for (let i = 0; i < MG65_KEYS.length; i++) {
        const cap = keycapRefs.current[i];
        if (cap) {
          cap.style.boxShadow = '';
          cap.style.borderColor = '';
        }
      }
      if (statusBarRef.current) {
        statusBarRef.current.style.background = '';
        statusBarRef.current.style.boxShadow = '';
      }
      return;
    }

    let rafId = 0;
    let lastAutoDrop = 0;

    const renderFrame = (nowMs: number) => {
      const nowSec = nowMs / 1000;
      const cfg = lightingRef.current ?? {
        brightness: 5,
        effect: 1,
        speed: 2,
        hue: 0,
        saturation: 255,
      };

      if (REACTIVE_EFFECTS.has(cfg.effect) && cfg.brightness > 0) {
        const interval = Math.max(0.45, 1.35 - cfg.speed * 0.18);
        if (nowSec - lastAutoDrop > interval) {
          lastAutoDrop = nowSec;
          pushTrigger(Math.floor(Math.random() * MG65_KEYS.length));
        }
      }

      triggersRef.current = triggersRef.current.filter((tr) => nowSec - tr.time < 2.6);
      const frame = computePerKeyFrame(cfg, nowSec, triggersRef.current);

      // 1. Optical under-plate LED diffuser behind the 63 cream keys
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          if (cfg.effect !== 0 && cfg.brightness > 0) {
            ctx.globalCompositeOperation = 'lighter';
            for (const { key, globalIdx } of mainKeys) {
              const c = frame[globalIdx];
              if (!c || c.intensity <= 0.02) continue;
              const cx = (key.x + key.w / 2) * unitSize + 5;
              const cy = (key.y + key.h / 2) * unitSize + 5;
              const rad = unitSize * (0.95 + key.w * 0.12);
              const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
              grad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, ${(0.88 * c.intensity).toFixed(3)})`);
              grad.addColorStop(0.55, `rgba(${c.r}, ${c.g}, ${c.b}, ${(0.38 * c.intensity).toFixed(3)})`);
              grad.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);
              ctx.fillStyle = grad;
              ctx.beginPath();
              ctx.arc(cx, cy, rad, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalCompositeOperation = 'source-over';
          }
        }
      }

      // 2. Subtle rim bleed around every keycap
      for (const { key, globalIdx } of mainKeys) {
        const cap = keycapRefs.current[globalIdx];
        const c = frame[globalIdx];
        if (!cap || !c) continue;
        const isCopper = key.id === '1,14';
        if (c.intensity > 0.02) {
          const glowA = Math.min(0.85, 0.25 + c.intensity * 0.65).toFixed(2);
          const rimA = Math.min(0.9, 0.3 + c.intensity * 0.6).toFixed(2);
          cap.style.borderColor = isCopper
            ? `rgba(255, 224, 210, 0.78)`
            : `rgba(${c.r}, ${c.g}, ${c.b}, ${rimA})`;
          cap.style.boxShadow = `inset 0 1px 2px rgba(255,255,255,0.85), 0 2px 0 ${
            isCopper ? '#8e5442' : '#9c9589'
          }, 0 0 ${Math.round(7 + c.intensity * 11)}px rgba(${c.r}, ${c.g}, ${c.b}, ${glowA})`;
        } else {
          cap.style.borderColor = '';
          cap.style.boxShadow = '';
        }
      }

      // 3. Right sidebar horizontal LED status strip + X-cluster subtle underglow
      const sample = frame[14] ?? frame[0];
      if (statusBarRef.current) {
        if (sample && sample.intensity > 0.02) {
          statusBarRef.current.style.background = `rgb(${sample.r}, ${sample.g}, ${sample.b})`;
          statusBarRef.current.style.boxShadow = `0 0 10px rgba(${sample.r}, ${sample.g}, ${sample.b}, 0.85)`;
        } else {
          statusBarRef.current.style.background = '';
          statusBarRef.current.style.boxShadow = '';
        }
      }

      for (const item of xClusterKeys) {
        const pathEl = xArmRefs.current[item.id];
        const c = frame[item.globalIdx];
        if (!pathEl || !c) continue;
        if (c.intensity > 0.02) {
          pathEl.style.filter = `drop-shadow(0 0 ${Math.round(4 + c.intensity * 7)}px rgba(${c.r}, ${c.g}, ${c.b}, 0.85))`;
        } else {
          pathEl.style.filter = '';
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [liveLighting, unitSize, mainKeys, xClusterKeys, pushTrigger]);

  const ccwInfo = encoderMapping ? describeKeycode(encoderMapping.ccw) : null;
  const cwInfo = encoderMapping ? describeKeycode(encoderMapping.cw) : null;

  /**
   * Renders authentic photo-faithful keycap legends on Layer 0 (when un-remapped),
   * or clean remapped functional legends on Layer 1/2/3 & customized keys.
   */
  const renderKeycapContent = (k: PhysicalKey, code: number) => {
    const info = describeKeycode(code);
    const factoryCode = FACTORY_L0_CODES[k.id];
    const isFactoryMatch =
      !layerKeymap || (activeLayer === 0 && (code === factoryCode || code === 0));
    const isCopperX = k.id === '1,14';

    // 1. Iconic Rose-Copper Metallic 'X' Artisan Keycap (top-right of 65% main block)
    if (isCopperX) {
      if (isFactoryMatch) {
        return (
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M6.2 6.2L17.8 17.8M17.8 6.2L6.2 17.8"
              stroke="#1f1c1a"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </svg>
        );
      }
      return (
        <>
          <span style={{ fontSize: 10, fontWeight: 700, color: '#1f1c1a' }}>{info.label}</span>
          <span className="cap-remapped-dot" style={{ background: '#1f1c1a' }} />
        </>
      );
    }

    // 2. Remapped or non-Layer-0 view: crisp functional label
    if (!isFactoryMatch) {
      const compact = info.label.length >= 5;
      return (
        <>
          {activeLayer === 0 && <span className="cap-remapped-dot" />}
          <span
            style={{
              fontSize: compact ? 9 : 11,
              fontWeight: 600,
              color: code === 0x0001 || code === 0xffff ? '#a0988c' : '#292724',
              textAlign: 'center',
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {info.label}
          </span>
          {(code === 0x0001 || code === 0xffff) && (
            <span style={{ fontSize: 7.5, color: '#aba397' }}>继承</span>
          )}
        </>
      );
    }

    // 3. Spacebar — sleek blank cream bar
    if (k.id === '5,5') {
      return null;
    }

    // 4. Number row with top-left shift symbol, bottom-left digit, bottom-right terracotta icon
    const numMeta = NUMBER_ROW_META[k.id];
    if (numMeta) {
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative',
            padding: '2px 3px',
          }}
        >
          <span
            style={{
              position: 'absolute',
              top: 2,
              left: 4,
              fontSize: 9.5,
              fontWeight: 600,
              lineHeight: 1,
            }}
          >
            {numMeta.top}
          </span>
          <span
            style={{
              position: 'absolute',
              bottom: 3,
              left: 4,
              fontSize: 10.5,
              fontWeight: 600,
              lineHeight: 1,
            }}
          >
            {numMeta.bot}
          </span>
          <span
            style={{
              position: 'absolute',
              bottom: 3,
              right: 3,
              fontSize: 7.5,
              color: '#df8368',
              fontWeight: 600,
              lineHeight: 1,
            }}
          >
            {numMeta.sub}
          </span>
        </div>
      );
    }

    // 5. Punctuation keys with stacked symbols
    const punct = DUAL_PUNCT_META[k.id];
    if (punct) {
      return (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            height: '76%',
            fontSize: 10.5,
            fontWeight: 500,
            lineHeight: 1,
          }}
        >
          <span>{punct.top}</span>
          <span>{punct.bot}</span>
        </div>
      );
    }

    // 6. Backspace — BACKSPACE + terracotta corner bracket & diagonal hatch
    if (k.id === '1,13') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '82%' }}>
          <span style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.06em' }}>BACKSPACE</span>
          <div className="cap-hatch" style={{ width: '100%' }} />
        </div>
      );
    }

    // 7. Enter — ENTER + terracotta corner brackets + diagonal hatch
    if (k.id === '3,13') {
      return (
        <div
          style={{
            position: 'relative',
            width: '84%',
            height: '74%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 3,
          }}
        >
          <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.07em' }}>ENTER</span>
          <div className="cap-hatch" style={{ width: '58%' }} />
          {/* 4 delicate terracotta corner brackets */}
          <span style={{ position: 'absolute', top: 0, left: 2, width: 5, height: 5, borderTop: '1.5px solid #df8368', borderLeft: '1.5px solid #df8368' }} />
          <span style={{ position: 'absolute', top: 0, right: 2, width: 5, height: 5, borderTop: '1.5px solid #df8368', borderRight: '1.5px solid #df8368' }} />
          <span style={{ position: 'absolute', bottom: 0, left: 2, width: 5, height: 5, borderBottom: '1.5px solid #df8368', borderLeft: '1.5px solid #df8368' }} />
          <span style={{ position: 'absolute', bottom: 0, right: 2, width: 5, height: 5, borderBottom: '1.5px solid #df8368', borderRight: '1.5px solid #df8368' }} />
        </div>
      );
    }

    // 8. Left & Right Shift — SHIFT + terracotta L-underline
    if (k.id === '4,0' || k.id === '4,13') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '70%' }}>
          <span style={{ fontSize: 8.5, fontWeight: 700, letterSpacing: '0.06em' }}>
            {k.id === '4,0' ? '// SHIFT' : 'SHIFT //'}
          </span>
          <div className="cap-underline" style={{ width: '75%' }} />
        </div>
      );
    }

    // 9. Arrows — clean hollow geometric triangles with subtle terracotta tick
    if (k.id === '4,14' || k.id === '5,13' || k.id === '5,14' || k.id === '5,15') {
      const rot =
        k.id === '4,14' ? 0 : k.id === '5,15' ? 90 : k.id === '5,14' ? 180 : 270;
      return (
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          style={{ transform: `rotate(${rot}deg)` }}
          aria-hidden="true"
        >
          <polygon
            points="8,3 13,11.5 3,11.5"
            fill="none"
            stroke="#2b2825"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <line x1="6" y1="14" x2="10" y2="14" stroke="#df8368" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    }

    // 10. Named modifier keys with terracotta underlines (ESCAPE, TAB, CAPSLOCK, CTRL, OPT, CMD, FN, INS, HOME, END)
    const modLabel = PHOTO_MOD_LABELS[k.id];
    if (modLabel) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
          <span
            style={{
              fontSize: modLabel.length >= 6 ? 7.5 : 8.5,
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            {modLabel === 'TAB' ? '| TAB |' : modLabel}
          </span>
          <div
            className="cap-underline"
            style={{
              width: modLabel.length >= 6 ? 28 : 16,
              background:
                modLabel === 'CAPSLOCK'
                  ? 'repeating-linear-gradient(90deg, #df8368 0 4px, transparent 4px 6px)'
                  : '#df8368',
            }}
          />
        </div>
      );
    }

    // 11. Standard Alphabet Keys (with subtle 3-dot homing bumps on F & J)
    const hasHoming = k.id === '3,4' || k.id === '3,7';
    return (
      <>
        <span style={{ fontSize: 13.5, fontWeight: 500, letterSpacing: '0.01em' }}>
          {info.label}
        </span>
        {hasHoming && (
          <span
            style={{
              position: 'absolute',
              bottom: 4,
              fontSize: 8,
              letterSpacing: 1,
              color: '#9e978c',
              lineHeight: 1,
            }}
          >
            •••
          </span>
        )}
      </>
    );
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', width: '100%', overflowX: 'auto', padding: '6px 0 10px' }}>
      <div className={`mg65-real-wrapper ${liveLighting ? 'lighting-stage' : ''}`}>
        {/* LEFT: Main 65% Pearl-Cream CNC Shell (63 keys) */}
        <div className="mg65-main-shell">
          <div className="mg65-plate" style={{ width: plateW + 10, height: plateH + 10 }}>
            {liveLighting && (
              <canvas
                ref={canvasRef}
                width={Math.round(plateW + 10)}
                height={Math.round(plateH + 10)}
                className="mg65-led-canvas"
              />
            )}

            <div style={{ position: 'relative', width: plateW, height: plateH, zIndex: 1 }}>
              {mainKeys.map(({ key: k, globalIdx }) => {
                const code = layerKeymap?.[k.row]?.[k.col] ?? 0;
                const info = describeKeycode(code);
                const isSelected =
                  selectedTarget?.type === 'key' && selectedTarget.key.id === k.id;
                const isPressed = pressedKeys?.has(k.id) ?? false;
                const isTested = testedKeys?.has(k.id) ?? false;
                const isCopperX = k.id === '1,14';

                return (
                  <button
                    key={k.id}
                    type="button"
                    title={`${info.title}  [矩阵 ${k.row},${k.col} · ${info.qmk} · 0x${code
                      .toString(16)
                      .toUpperCase()
                      .padStart(4, '0')}]`}
                    onClick={() => {
                      if (liveLighting) pushTrigger(globalIdx);
                      onSelectTarget?.({ type: 'key', key: k });
                    }}
                    className={`mg65-key ${isSelected ? 'selected' : ''} ${
                      isPressed ? 'pressed' : ''
                    } ${isTested ? 'tested' : ''}`}
                    style={{
                      left: k.x * unitSize,
                      top: k.y * unitSize,
                      width: k.w * unitSize,
                      height: k.h * unitSize,
                    }}
                  >
                    <div
                      ref={(el) => {
                        keycapRefs.current[globalIdx] = el;
                      }}
                      className={`mg65-keycap ${isCopperX ? 'cap-copper-x' : 'cap-cream'}`}
                    >
                      {renderKeycapContent(k, code)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Seamless aluminum step bridge */}
        <div className="mg65-side-bridge" />

        {/* RIGHT: 1:1 Authentic 3-Box Side Module */}
        <div className="mg65-side-module" style={{ width: sideWidth }}>
          {/* Upper Combined Frame: Box 1 (Vertical Volume Roller) + LED Strip + Box 2 (X 4-Key Cluster) */}
          <div className="mg65-side-upper">
            {/* BOX 1: Horizontal-Axis Vertical-Rolling Knurled Drum */}
            <div className="mg65-drum-frame">
              <div className="mg65-drum-well">
                <div className="mg65-drum-cylinder">
                  <button
                    type="button"
                    title={`向上滚动 (CW): ${cwInfo?.title ?? '音量+'}`}
                    onClick={() => onSelectTarget?.({ type: 'encoder', direction: 'cw' })}
                    className={`mg65-drum-half ${
                      selectedTarget?.type === 'encoder' && selectedTarget.direction === 'cw'
                        ? 'selected'
                        : ''
                    }`}
                  >
                    <span>▲ {cwInfo?.label ?? '音量+'}</span>
                  </button>
                  <button
                    type="button"
                    title={`向下滚动 (CCW): ${ccwInfo?.title ?? '音量-'}`}
                    onClick={() => onSelectTarget?.({ type: 'encoder', direction: 'ccw' })}
                    className={`mg65-drum-half ${
                      selectedTarget?.type === 'encoder' && selectedTarget.direction === 'ccw'
                        ? 'selected'
                        : ''
                    }`}
                  >
                    <span>▼ {ccwInfo?.label ?? '音量-'}</span>
                  </button>
                </div>
              </div>
              <div className="mg65-engraving">
                <span>MG SERIES</span>
                <span>−  +</span>
              </div>
            </div>

            {/* Frosted Horizontal Status Light Bar */}
            <div ref={statusBarRef} className="mg65-status-bar" />

            {/* BOX 2: Sculpted X-Shaped 4-Corner Button Cluster */}
            <div className="mg65-x-box">
              <svg
                viewBox="0 0 100 100"
                style={{ width: '100%', height: '100%', display: 'block' }}
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="xArmGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#faf8f3" />
                    <stop offset="100%" stopColor="#e6e1d7" />
                  </linearGradient>
                  <linearGradient id="xArmSelected" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#f3e6e0" />
                    <stop offset="100%" stopColor="#e3cbc1" />
                  </linearGradient>
                  <filter id="xDrop" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow dx="0" dy="1.8" stdDeviation="1.4" floodColor="#50483c" floodOpacity="0.24" />
                  </filter>
                </defs>

                {/* Sculpted raised X composed of 4 individually addressable arms meeting at (50,50) */}
                {xClusterKeys.map((item) => {
                  const isSel =
                    selectedTarget?.type === 'key' && selectedTarget.key.id === item.id;
                  const isPress = pressedKeys?.has(item.id) ?? false;
                  const isTest = testedKeys?.has(item.id) ?? false;
                  const isHov = hoveredX === item.id;

                  // 4 diagonal rounded arms pointing to TL, TR, BL, BR
                  const armPaths: Record<string, string> = {
                    tl: 'M 50 50 L 39 50 L 14 25 A 8 8 0 0 1 25 14 L 50 39 Z',
                    tr: 'M 50 50 L 50 39 L 75 14 A 8 8 0 0 1 86 25 L 61 50 Z',
                    bl: 'M 50 50 L 50 61 L 25 86 A 8 8 0 0 1 14 75 L 39 50 Z',
                    br: 'M 50 50 L 61 50 L 86 75 A 8 8 0 0 1 75 86 L 50 61 Z',
                  };

                  const fill = isPress
                    ? '#996152'
                    : isSel || isTest
                      ? 'url(#xArmSelected)'
                      : isHov
                        ? '#f5ede8'
                        : 'url(#xArmGrad)';

                  const stroke = isSel
                    ? '#996152'
                    : isPress
                      ? '#7a493c'
                      : '#d1cabe';

                  return (
                    <path
                      key={item.id}
                      ref={(el) => {
                        xArmRefs.current[item.id] = el;
                      }}
                      d={armPaths[item.quadrant]}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSel ? '2.2' : '1.1'}
                      filter="url(#xDrop)"
                    />
                  );
                })}

                {/* Smooth center hub seam */}
                <circle cx="50" cy="50" r="6" fill="#f3f0e8" />

                {/* Subtle debossed arm-tip symbols matching the photo */}
                <text x="20" y="23" textAnchor="middle" fontSize="9" fill="#a29b90" fontWeight="700">‹</text>
                <text x="80" y="23" textAnchor="middle" fontSize="9" fill="#a29b90" fontWeight="700">›</text>
                <text x="20" y="83" textAnchor="middle" fontSize="9" fill="#a29b90" fontWeight="700">×</text>
                <text x="80" y="83" textAnchor="middle" fontSize="8" fill="#a29b90" fontWeight="700">○</text>
              </svg>

              {/* 4 clickable quadrant hit zones over the 4 corners of the X */}
              {xClusterKeys.map((item) => {
                const code = layerKeymap?.[item.key.row]?.[item.key.col] ?? 0;
                const info = describeKeycode(code);
                const posStyle: React.CSSProperties =
                  item.quadrant === 'tl'
                    ? { top: 0, left: 0 }
                    : item.quadrant === 'tr'
                      ? { top: 0, right: 0 }
                      : item.quadrant === 'bl'
                        ? { bottom: 0, left: 0 }
                        : { bottom: 0, right: 0 };
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="mg65-x-hit"
                    style={posStyle}
                    title={`X型键 [${item.quadrant.toUpperCase()}]: ${info.title} (矩阵 ${item.key.row},${item.key.col})`}
                    onMouseEnter={() => setHoveredX(item.id)}
                    onMouseLeave={() => setHoveredX(null)}
                    onClick={() => {
                      if (liveLighting) pushTrigger(item.globalIdx);
                      onSelectTarget?.({ type: 'key', key: item.key });
                    }}
                  />
                );
              })}
            </div>
          </div>

          {/* BOX 3: Bottom 2.4G Receiver Magnetic Storage Cover (Diagonal Ribbed + Embossed IQUNIX Logo) */}
          <div className="mg65-storage-box" title="2.4G 无线接收器磁吸收纳盒（装饰还原）">
            <div className="mg65-storage-lid">
              <span className="mg65-storage-logo">IQUNIX</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
