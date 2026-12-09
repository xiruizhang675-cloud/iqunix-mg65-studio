import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { describeKeycode, DOM_CODE_TO_QMK } from '../../shared/keycodes';
import type {
  EncoderMapping,
  LightingState,
  MgModelSpec,
  PhysicalKey,
  ThemeMode,
} from '../../shared/types';
import {
  computePerKeyFrame,
  getKeyCenters,
  REACTIVE_EFFECTS,
  type KeyTrigger,
} from '../utils/lighting-engine';

export type SelectedTarget =
  | { type: 'key'; key: PhysicalKey }
  | { type: 'encoder'; direction: 'ccw' | 'cw' }
  | null;

interface KeyboardCanvasProps {
  model: MgModelSpec;
  theme?: ThemeMode;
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
}

export const KeyboardCanvas: React.FC<KeyboardCanvasProps> = ({
  model,
  theme = 'light',
  layerKeymap,
  encoderMapping,
  activeLayer = 0,
  selectedTarget = null,
  onSelectTarget,
  lighting = null,
  liveLighting = false,
  pressedKeys,
  testedKeys,
}) => {
  const isDark = theme === 'dark';
  const isDarkRef = useRef<boolean>(isDark);
  isDarkRef.current = isDark;
  const unitSize = model.unitSize;
  const plateW = model.mainCols * unitSize;
  const plateH = model.mainRows * unitSize;
  const sideWidth = Math.round(unitSize * (model.mainRows === 6 ? 2.18 : 2.15));
  const isSixRow = model.mainRows === 6;

  const mainKeyEntries = useMemo(
    () =>
      model.mainKeys.map((key, idx) => ({
        key,
        globalIdx: idx,
      })),
    [model],
  );

  const xClusterEntries = useMemo(
    () =>
      model.xClusterArms.map((arm, idx) => {
        const globalIdx = model.mainKeys.length + idx;
        return {
          arm,
          globalIdx,
          key: model.allKeys[globalIdx],
        };
      }),
    [model],
  );

  const [hoveredX, setHoveredX] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusBarRef = useRef<HTMLDivElement | null>(null);
  const keycapRefs = useRef<Array<HTMLDivElement | null>>([]);
  const xArmRefs = useRef<Record<string, SVGPathElement | null>>({});
  const lightingRef = useRef<LightingState | null>(lighting);
  const modelRef = useRef<MgModelSpec>(model);
  const triggersRef = useRef<KeyTrigger[]>([]);
  const hueCounterRef = useRef<number>(12);

  lightingRef.current = lighting;
  modelRef.current = model;

  // Reset keycap refs when model changes
  useEffect(() => {
    triggersRef.current = [];
    setHoveredX(null);
  }, [model.id]);

  const pushTrigger = useCallback((keyIdx: number) => {
    const centers = getKeyCenters(modelRef.current);
    const kc = centers[keyIdx];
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
      const idx = model.allKeys.findIndex((k) => layerKeymap[k.row]?.[k.col] === qmk);
      if (idx >= 0) pushTrigger(idx);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [liveLighting, layerKeymap, model, pushTrigger]);

  // 60fps Per-Key Optical RGB Renderer (active ONLY on Lighting page)
  useEffect(() => {
    if (!liveLighting) {
      for (let i = 0; i < keycapRefs.current.length; i++) {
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
      const m = modelRef.current;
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
          pushTrigger(Math.floor(Math.random() * m.allKeys.length));
        }
      }

      triggersRef.current = triggersRef.current.filter((tr) => nowSec - tr.time < 2.6);
      const frame = computePerKeyFrame(m, cfg, nowSec, triggersRef.current);

      // 1. Optical under-plate LED diffuser behind all main keys
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          if (cfg.effect !== 0 && cfg.brightness > 0) {
            ctx.globalCompositeOperation = 'lighter';
            for (const { key, globalIdx } of mainKeyEntries) {
              const c = frame[globalIdx];
              if (!c || c.intensity <= 0.02) continue;
              const cx = (key.x + key.w / 2) * unitSize + 5;
              const cy = (key.y + key.h / 2) * unitSize + 5;
              const rad = unitSize * (0.95 + Math.max(key.w, key.h) * 0.12);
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

      // 2. Subtle rim bleed around every main keycap
      for (const { key, globalIdx } of mainKeyEntries) {
        const cap = keycapRefs.current[globalIdx];
        const c = frame[globalIdx];
        if (!cap || !c) continue;
        const isCopper = m.keycapVisuals[key.id]?.kind === 'copper-x';
        if (c.intensity > 0.02) {
          const glowA = Math.min(0.85, 0.25 + c.intensity * 0.65).toFixed(2);
          const rimA = Math.min(0.9, 0.3 + c.intensity * 0.6).toFixed(2);
          const darkMode = isDarkRef.current;
          cap.style.borderColor = isCopper
            ? 'rgba(255, 224, 210, 0.72)'
            : `rgba(${c.r}, ${c.g}, ${c.b}, ${rimA})`;
          cap.style.boxShadow = `inset 0 1px 1px rgba(255,255,255,${darkMode ? '0.16' : '0.85'}), 0 2px 0 ${
            isCopper ? (darkMode ? '#6e4234' : '#8e5442') : (darkMode ? '#211f1c' : '#9c9589')
          }, 0 0 ${Math.round(7 + c.intensity * 11)}px rgba(${c.r}, ${c.g}, ${c.b}, ${glowA})`;
        } else {
          cap.style.borderColor = '';
          cap.style.boxShadow = '';
        }
      }

      // 3. Right Pro sidebar LED status strip + X-cluster subtle underglow
      if (m.hasProSidebar) {
        const sample = frame[Math.min(14, frame.length - 1)] ?? frame[0];
        if (statusBarRef.current) {
          if (sample && sample.intensity > 0.02) {
            statusBarRef.current.style.background = `rgb(${sample.r}, ${sample.g}, ${sample.b})`;
            statusBarRef.current.style.boxShadow = `0 0 10px rgba(${sample.r}, ${sample.g}, ${sample.b}, 0.85)`;
          } else {
            statusBarRef.current.style.background = '';
            statusBarRef.current.style.boxShadow = '';
          }
        }

        for (const item of xClusterEntries) {
          const pathEl = xArmRefs.current[item.arm.id];
          const c = frame[item.globalIdx];
          if (!pathEl || !c) continue;
          if (c.intensity > 0.02) {
            pathEl.style.filter = `drop-shadow(0 0 ${Math.round(4 + c.intensity * 7)}px rgba(${c.r}, ${c.g}, ${c.b}, 0.85))`;
          } else {
            pathEl.style.filter = '';
          }
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [liveLighting, unitSize, mainKeyEntries, xClusterEntries, model.id, pushTrigger]);

  const ccwInfo = encoderMapping ? describeKeycode(encoderMapping.ccw, model.customKeycodes) : null;
  const cwInfo = encoderMapping ? describeKeycode(encoderMapping.cw, model.customKeycodes) : null;

  const isCompactBoard = unitSize <= 43;

  /**
   * Renders photo-faithful keycap legends on Layer 0 (when un-remapped or offline preview),
   * or clean remapped functional labels on Layer 1/2/3 & customized keys.
   */
  const renderKeycapContent = (k: PhysicalKey, code: number) => {
    const info = describeKeycode(code, model.customKeycodes);
    const factoryCode = model.factoryL0Codes[k.id];
    const visual = model.keycapVisuals[k.id];
    const isFactoryMatch =
      !layerKeymap ||
      (activeLayer === 0 && (code === factoryCode || code === 0 || code === 0xffff));

    // 1. Rose-Copper Metallic 'X' Artisan Keycap (MG65)
    if (visual?.kind === 'copper-x') {
      if (isFactoryMatch) {
        return (
          <svg width={isCompactBoard ? 18 : 22} height={isCompactBoard ? 18 : 22} viewBox="0 0 24 24" aria-hidden="true">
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

    // 2. Cream 'X' Keycap with terracotta underline (MG75)
    if (visual?.kind === 'cream-x') {
      if (isFactoryMatch) {
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M5.5 5.5L18.5 18.5M18.5 5.5L5.5 18.5"
                stroke="var(--cap-ink)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </svg>
            <div className="cap-underline" style={{ width: 14 }} />
          </div>
        );
      }
    }

    // 3. Remapped or Layer 1/2/3 view
    if (!isFactoryMatch || !visual) {
      const compact = info.label.length >= 4;
      return (
        <>
          {activeLayer === 0 && <span className="cap-remapped-dot" />}
          <span
            style={{
              fontSize: compact ? (isCompactBoard ? 8 : 9) : (isCompactBoard ? 9.5 : 11),
              fontWeight: 600,
              color: code === 0x0001 || code === 0xffff ? 'var(--cap-muted)' : 'var(--cap-ink)',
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
            <span style={{ fontSize: 7, color: 'var(--cap-muted)' }}>继承</span>
          )}
        </>
      );
    }

    // 4. Authentic photo-faithful keycap rendering by kind
    switch (visual.kind) {
      case 'space':
        return null;

      case 'num-mac':
        return (
          <div style={{ width: '100%', height: '100%', position: 'relative', padding: '2px 3px' }}>
            <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 9, fontWeight: 600, lineHeight: 1 }}>
              {visual.top}
            </span>
            <span style={{ position: 'absolute', bottom: 3, left: 4, fontSize: 10, fontWeight: 600, lineHeight: 1 }}>
              {visual.bot}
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
              {visual.sub}
            </span>
          </div>
        );

      case 'f-mac':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isCompactBoard ? 2 : 3 }}>
            <span style={{ fontSize: isCompactBoard ? 8.5 : 9.5, fontWeight: 600, lineHeight: 1 }}>
              {visual.top}
            </span>
            <span style={{ fontSize: isCompactBoard ? 7 : 8, color: '#df8368', fontWeight: 600, lineHeight: 1 }}>
              {visual.sub}
            </span>
          </div>
        );

      case 'dual':
        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: '76%',
              fontSize: isCompactBoard ? 9 : 10,
              fontWeight: 500,
              lineHeight: 1,
            }}
          >
            <span>{visual.top}</span>
            <span>{visual.bot}</span>
          </div>
        );

      case 'hatch-mod':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '82%' }}>
            <span style={{ fontSize: isCompactBoard ? 7 : 8.5, fontWeight: 700, letterSpacing: '0.04em' }}>
              {visual.label}
            </span>
            <div className="cap-hatch" style={{ width: '100%' }} />
          </div>
        );

      case 'mod-bracket':
        return (
          <div
            style={{
              position: 'relative',
              width: '82%',
              height: '70%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: isCompactBoard ? 7.5 : 8.5, fontWeight: 700, letterSpacing: '0.03em' }}>
              {visual.label}
            </span>
            <span style={{ position: 'absolute', top: 0, left: 0, width: 4, height: 4, borderTop: '1.2px solid #df8368', borderLeft: '1.2px solid #df8368' }} />
            <span style={{ position: 'absolute', top: 0, right: 0, width: 4, height: 4, borderTop: '1.2px solid #df8368', borderRight: '1.2px solid #df8368' }} />
            <span style={{ position: 'absolute', bottom: 0, left: 0, width: 4, height: 4, borderBottom: '1.2px solid #df8368', borderLeft: '1.2px solid #df8368' }} />
            <span style={{ position: 'absolute', bottom: 0, right: 0, width: 4, height: 4, borderBottom: '1.2px solid #df8368', borderRight: '1.2px solid #df8368' }} />
          </div>
        );

      case 'enter':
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
            <span style={{ fontSize: isCompactBoard ? 8 : 9, fontWeight: 700, letterSpacing: '0.06em' }}>
              ENTER
            </span>
            <div className="cap-hatch" style={{ width: '58%' }} />
            <span style={{ position: 'absolute', top: 0, left: 2, width: 5, height: 5, borderTop: '1.5px solid #df8368', borderLeft: '1.5px solid #df8368' }} />
            <span style={{ position: 'absolute', top: 0, right: 2, width: 5, height: 5, borderTop: '1.5px solid #df8368', borderRight: '1.5px solid #df8368' }} />
            <span style={{ position: 'absolute', bottom: 0, left: 2, width: 5, height: 5, borderBottom: '1.5px solid #df8368', borderLeft: '1.5px solid #df8368' }} />
            <span style={{ position: 'absolute', bottom: 0, right: 2, width: 5, height: 5, borderBottom: '1.5px solid #df8368', borderRight: '1.5px solid #df8368' }} />
          </div>
        );

      case 'shift':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: '74%' }}>
            <span style={{ fontSize: isCompactBoard ? 7.5 : 8.5, fontWeight: 700, letterSpacing: '0.05em' }}>
              {visual.side === 'left' ? '// SHIFT' : 'SHIFT //'}
            </span>
            <div className="cap-underline" style={{ width: '75%' }} />
          </div>
        );

      case 'arrow':
        return (
          <svg
            width={isCompactBoard ? 12 : 14}
            height={isCompactBoard ? 12 : 14}
            viewBox="0 0 16 16"
            style={{ transform: `rotate(${visual.arrowRot ?? 0}deg)` }}
            aria-hidden="true"
          >
            <polygon
              points="8,3 13,11.5 3,11.5"
              fill="none"
              stroke="var(--cap-ink)"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <line x1="6" y1="14" x2="10" y2="14" stroke="var(--cap-accent)" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        );

      case 'mod-line': {
        const lbl = visual.label ?? '';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.5 }}>
            <span
              style={{
                fontSize: lbl.length >= 6 ? (isCompactBoard ? 6.5 : 7.5) : (isCompactBoard ? 7.5 : 8.5),
                fontWeight: 700,
                letterSpacing: '0.03em',
              }}
            >
              {lbl}
            </span>
            <div
              className="cap-underline"
              style={{
                width: lbl.length >= 6 ? 24 : 14,
                background: visual.dashed
                  ? 'repeating-linear-gradient(90deg, #df8368 0 4px, transparent 4px 6px)'
                  : '#df8368',
              }}
            />
          </div>
        );
      }

      case 'numpad-sub':
        return (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <span style={{ fontSize: isCompactBoard ? 10 : 11.5, fontWeight: 600, lineHeight: 1 }}>
              {visual.top}
            </span>
            <span style={{ fontSize: 6.5, color: '#df8368', fontWeight: 700, lineHeight: 1 }}>
              {visual.sub}
            </span>
          </div>
        );

      case 'alpha':
      default:
        return (
          <>
            <span style={{ fontSize: isCompactBoard ? 11.5 : 13.5, fontWeight: 500, letterSpacing: '0.01em' }}>
              {visual.label ?? info.label}
            </span>
            {visual.homing && (
              <span
                style={{
                  position: 'absolute',
                  bottom: 3,
                  fontSize: 7.5,
                  letterSpacing: 1,
                  color: 'var(--cap-homing)',
                  lineHeight: 1,
                }}
              >
                •••
              </span>
            )}
          </>
        );
    }
  };

  return (
    <div style={{ display: 'flex', justifyContent: 'center', width: '100%', overflowX: 'auto', padding: '6px 0 10px' }}>
      <div className={`mg65-real-wrapper ${liveLighting ? 'lighting-stage' : ''}`}>
        {/* LEFT: Main Pearl-Cream CNC Shell (MG65 16x5 / MG75 16x6 / MG96 19x6) */}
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
              {mainKeyEntries.map(({ key: k, globalIdx }) => {
                const code = layerKeymap?.[k.row]?.[k.col] ?? 0;
                const info = describeKeycode(code, model.customKeycodes);
                const isSelected =
                  selectedTarget?.type === 'key' && selectedTarget.key.id === k.id;
                const isPressed = pressedKeys?.has(k.id) ?? false;
                const isTested = testedKeys?.has(k.id) ?? false;
                const isCopperX = model.keycapVisuals[k.id]?.kind === 'copper-x';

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

        {/* RIGHT PRO 3-BOX MODULE (Rendered ONLY on Pro models: MG65 Pro / MG75 Pro / MG96 Pro) */}
        {model.hasProSidebar && (
          <>
            <div className="mg65-side-bridge" />

            <div className="mg65-side-module" style={{ width: sideWidth }}>
              {/* Upper Combined Frame: Box 1 (Vertical Volume Roller) + LED Strip + Box 2 (X 4-Key Cluster) */}
              <div className="mg65-side-upper">
                {/* BOX 1: Vertical-Rolling Knurled Drum */}
                <div className="mg65-drum-frame">
                  <div className="mg65-drum-well">
                    <div className="mg65-drum-cylinder">
                      <button
                        type="button"
                        title={`向上滚动 (CW · e${model.encoderId}): ${cwInfo?.title ?? '音量+'}`}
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
                        title={`向下滚动 (CCW · e${model.encoderId}): ${ccwInfo?.title ?? '音量-'}`}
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
                    <span>{model.rollerEngraving}</span>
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
                      <linearGradient id={`xArmGrad-${model.id}-${theme}`} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={isDark ? '#4a4640' : '#faf8f3'} />
                        <stop offset="100%" stopColor={isDark ? '#383430' : '#e6e1d7'} />
                      </linearGradient>
                      <linearGradient id={`xArmSel-${model.id}-${theme}`} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={isDark ? '#5a3f37' : '#f3e6e0'} />
                        <stop offset="100%" stopColor={isDark ? '#46302a' : '#e3cbc1'} />
                      </linearGradient>
                      <filter id={`xDrop-${model.id}-${theme}`} x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow
                          dx="0"
                          dy="1.8"
                          stdDeviation="1.4"
                          floodColor={isDark ? '#121110' : '#50483c'}
                          floodOpacity={isDark ? '0.55' : '0.24'}
                        />
                      </filter>
                    </defs>

                    {xClusterEntries.map(({ arm }) => {
                      const isSel =
                        selectedTarget?.type === 'key' && selectedTarget.key.id === arm.id;
                      const isPress = pressedKeys?.has(arm.id) ?? false;
                      const isTest = testedKeys?.has(arm.id) ?? false;
                      const isHov = hoveredX === arm.id;

                      const armPaths: Record<string, string> = {
                        tl: 'M 50 50 L 39 50 L 14 25 A 8 8 0 0 1 25 14 L 50 39 Z',
                        tr: 'M 50 50 L 50 39 L 75 14 A 8 8 0 0 1 86 25 L 61 50 Z',
                        bl: 'M 50 50 L 50 61 L 25 86 A 8 8 0 0 1 14 75 L 39 50 Z',
                        br: 'M 50 50 L 61 50 L 86 75 A 8 8 0 0 1 75 86 L 50 61 Z',
                      };

                      const fill = isPress
                        ? isDark ? '#d69887' : '#996152'
                        : isSel || isTest
                          ? `url(#xArmSel-${model.id}-${theme})`
                          : isHov
                            ? isDark ? '#4e4842' : '#f5ede8'
                            : `url(#xArmGrad-${model.id}-${theme})`;

                      const stroke = isSel
                        ? isDark ? '#d69887' : '#996152'
                        : isPress
                          ? isDark ? '#b87d6d' : '#7a493c'
                          : isDark ? '#5d5750' : '#d1cabe';

                      return (
                        <path
                          key={arm.id}
                          ref={(el) => {
                            xArmRefs.current[arm.id] = el;
                          }}
                          d={armPaths[arm.quadrant]}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSel ? '2.2' : '1.1'}
                          filter={`url(#xDrop-${model.id}-${theme})`}
                        />
                      );
                    })}

                    <circle cx="50" cy="50" r="6" fill={isDark ? '#433f3a' : '#f3f0e8'} />

                    <text x="20" y="23" textAnchor="middle" fontSize="9" fill={isDark ? '#a8a096' : '#a29b90'} fontWeight="700">‹</text>
                    <text x="80" y="23" textAnchor="middle" fontSize="9" fill={isDark ? '#a8a096' : '#a29b90'} fontWeight="700">›</text>
                    <text x="20" y="83" textAnchor="middle" fontSize="9" fill={isDark ? '#a8a096' : '#a29b90'} fontWeight="700">×</text>
                    <text x="80" y="83" textAnchor="middle" fontSize="8" fill={isDark ? '#a8a096' : '#a29b90'} fontWeight="700">○</text>
                  </svg>

                  {xClusterEntries.map(({ arm, key, globalIdx }) => {
                    const code = layerKeymap?.[arm.row]?.[arm.col] ?? 0;
                    const info = describeKeycode(code, model.customKeycodes);
                    const posStyle: React.CSSProperties =
                      arm.quadrant === 'tl'
                        ? { top: 0, left: 0 }
                        : arm.quadrant === 'tr'
                          ? { top: 0, right: 0 }
                          : arm.quadrant === 'bl'
                            ? { bottom: 0, left: 0 }
                            : { bottom: 0, right: 0 };
                    return (
                      <button
                        key={arm.id}
                        type="button"
                        className="mg65-x-hit"
                        style={posStyle}
                        title={`X型键 [${arm.quadrant.toUpperCase()}]: ${info.title} (矩阵 ${arm.row},${arm.col})`}
                        onMouseEnter={() => setHoveredX(arm.id)}
                        onMouseLeave={() => setHoveredX(null)}
                        onClick={() => {
                          if (liveLighting) pushTrigger(globalIdx);
                          onSelectTarget?.({ type: 'key', key });
                        }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* BOX 3: Bottom 2.4G Receiver Magnetic Storage Cover (elongated on 6-row MG75/MG96 Pro!) */}
              <div
                className={`mg65-storage-box ${isSixRow ? 'tall-6row' : ''}`}
                title="2.4G 无线接收器磁吸收纳盒（装饰还原）"
              >
                <div className="mg65-storage-lid">
                  <span className="mg65-storage-logo">IQUNIX</span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
