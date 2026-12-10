import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, SlidersHorizontal, Sparkles, Sun, Zap } from 'lucide-react';
import { MG65_LIGHTING_EFFECTS } from '../../shared/mg65-layout';
import type { KeyboardSnapshot, LightingState, MgModelSpec, ThemeMode } from '../../shared/types';
import { REACTIVE_EFFECTS } from '../utils/lighting-engine';
import { KeyboardCanvas } from './KeyboardCanvas';

interface LightingViewProps {
  model: MgModelSpec;
  theme: ThemeMode;
  snapshot: KeyboardSnapshot | null;
  connected: boolean;
  onUpdateLighting: (lighting: LightingState, save?: boolean) => Promise<void>;
}

const STREAM_INTERVAL_MS = 55;

const LIGHTING_SHORTCUTS: Array<{ label: string; keys: [string, string] }> = [
  { label: '背光开 / 关', keys: ['Fn', 'Z'] },
  { label: '背光模式切换', keys: ['Fn', 'Enter'] },
  { label: '背光颜色切换', keys: ['Fn', '右 Shift'] },
  { label: '背光亮度 +', keys: ['Fn', 'C'] },
  { label: '背光亮度 -', keys: ['Fn', 'X'] },
  { label: '光效加速', keys: ['Fn', 'N'] },
  { label: '光效减速', keys: ['Fn', 'V'] },
];

const kbdStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: 24,
  height: 22,
  padding: '0 6px',
  borderRadius: 6,
  background: 'var(--md-surface-container-lowest)',
  border: '1px solid var(--md-outline-variant)',
  boxShadow: '0 1px 0 var(--md-outline-variant)',
  fontFamily: 'var(--font-mono)',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--md-on-surface)',
  lineHeight: 1,
};

export const LightingView: React.FC<LightingViewProps> = ({
  model,
  theme,
  snapshot,
  connected,
  onUpdateLighting,
}) => {
  const [draft, setDraft] = useState<LightingState>(
    snapshot?.lighting ?? {
      brightness: 5,
      effect: 17,
      speed: 2,
      hue: 0,
      saturation: 255,
    },
  );
  const [syncing, setSyncing] = useState(false);

  const interactingRef = useRef(false);
  const lastStreamAtRef = useRef(0);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightCountRef = useRef(0);

  useEffect(() => {
    if (snapshot?.lighting && !interactingRef.current && inFlightCountRef.current === 0) {
      setDraft(snapshot.lighting);
    }
  }, [snapshot?.lighting]);

  useEffect(() => {
    return () => {
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
    };
  }, []);

  const dispatchLighting = (next: LightingState, save: boolean) => {
    if (!connected) return;
    inFlightCountRef.current += 1;
    setSyncing(true);
    void onUpdateLighting(next, save).finally(() => {
      inFlightCountRef.current = Math.max(0, inFlightCountRef.current - 1);
      if (inFlightCountRef.current === 0) setSyncing(false);
    });
  };

  const streamUpdate = (next: LightingState) => {
    interactingRef.current = true;
    setDraft(next);
    if (!connected) return;

    const now = performance.now();
    const elapsed = now - lastStreamAtRef.current;
    if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);

    if (elapsed >= STREAM_INTERVAL_MS) {
      lastStreamAtRef.current = now;
      dispatchLighting(next, false);
    } else {
      pendingTimerRef.current = setTimeout(() => {
        lastStreamAtRef.current = performance.now();
        dispatchLighting(next, false);
      }, STREAM_INTERVAL_MS - elapsed);
    }
  };

  const commitUpdate = (next: LightingState) => {
    interactingRef.current = false;
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setDraft(next);
    dispatchLighting(next, true);
  };

  const activeEffect =
    MG65_LIGHTING_EFFECTS.find((e) => e.id === draft.effect) ?? MG65_LIGHTING_EFFECTS[0];

  const isOff = draft.effect === 0;
  const isReactive = REACTIVE_EFFECTS.has(draft.effect);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Real-Time 60fps Per-Key Rendered Keyboard Preview */}
      <KeyboardCanvas
        model={model}
        theme={theme}
        layerKeymap={snapshot?.keymaps[0] ?? null}
        encoderMapping={
          snapshot?.encodersById?.[model.encoderId]?.[0] ?? snapshot?.encoders[0] ?? null
        }
        lighting={draft}
        liveLighting
      />

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 18, alignItems: 'start' }}>
        {/* Left Parameter Panel — only safe, reliable hardware controls */}
        <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={16} color="var(--md-primary)" />
              <span style={{ fontSize: 15, fontWeight: 600 }}>灯光调节</span>
            </div>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                color: 'var(--md-on-surface-muted)',
              }}
            >
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: !connected
                    ? 'var(--md-outline)'
                    : syncing
                      ? 'var(--md-primary)'
                      : 'var(--md-secondary)',
                }}
              />
              {!connected ? '离线预览' : syncing ? '同步中' : '实时生效'}
            </span>
          </div>

          {isOff ? (
            <div
              style={{
                padding: '26px 10px',
                textAlign: 'center',
                color: 'var(--md-on-surface-muted)',
                fontSize: 13,
                lineHeight: 1.7,
              }}
            >
              背光已关闭
              <br />
              在右侧选择任意灯效即可开启
            </div>
          ) : (
            <>
              {/* Brightness */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      color: 'var(--md-on-surface-variant)',
                    }}
                  >
                    <Sun size={15} /> 背光亮度
                  </span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                    {draft.brightness} / 9
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={9}
                  step={1}
                  value={draft.brightness}
                  onChange={(e) => streamUpdate({ ...draft, brightness: Number(e.target.value) })}
                  onPointerUp={(e) =>
                    commitUpdate({ ...draft, brightness: Number(e.currentTarget.value) })
                  }
                  onKeyUp={(e) =>
                    commitUpdate({ ...draft, brightness: Number(e.currentTarget.value) })
                  }
                />
              </div>

              {/* Speed — only rendered for animated modes */}
              {activeEffect.supportsSpeed && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: 'var(--md-on-surface-variant)',
                      }}
                    >
                      <Zap size={15} /> 动态速率
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      {draft.speed} / 4
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={1}
                    value={draft.speed}
                    onChange={(e) => streamUpdate({ ...draft, speed: Number(e.target.value) })}
                    onPointerUp={(e) =>
                      commitUpdate({ ...draft, speed: Number(e.currentTarget.value) })
                    }
                    onKeyUp={(e) =>
                      commitUpdate({ ...draft, speed: Number(e.currentTarget.value) })
                    }
                  />
                </div>
              )}
            </>
          )}

          {/* Complete Onboard Lighting Shortcuts Reference */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              paddingTop: 16,
              borderTop: '1px solid var(--md-outline-variant)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 600,
                  color: 'var(--md-on-surface)',
                }}
              >
                <Keyboard size={14} color="var(--md-primary)" />
                键盘灯光快捷键
              </span>
              <span style={{ fontSize: 11.5, color: 'var(--md-on-surface-muted)' }}>短按组合</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {LIGHTING_SHORTCUTS.map((item) => (
                <div
                  key={item.label}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 12.5,
                  }}
                >
                  <span style={{ color: 'var(--md-on-surface-variant)' }}>{item.label}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    <kbd style={kbdStyle}>{item.keys[0]}</kbd>
                    <span style={{ fontSize: 11, color: 'var(--md-on-surface-muted)' }}>+</span>
                    <kbd style={kbdStyle}>{item.keys[1]}</kbd>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Effects Selector */}
        <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="var(--md-primary)" />
              <span style={{ fontSize: 15, fontWeight: 600 }}>灯效模式</span>
              {isReactive && (
                <span className="chip chip-online" style={{ height: 24, fontSize: 11 }}>
                  敲击按键可试看效果
                </span>
              )}
            </div>
            <span style={{ fontSize: 12.5, color: 'var(--md-on-surface-muted)' }}>
              {activeEffect.zhName}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(176px, 1fr))',
              gap: 8,
            }}
          >
            {MG65_LIGHTING_EFFECTS.map((eff) => {
              const isActive = draft.effect === eff.id;
              return (
                <button
                  key={eff.id}
                  type="button"
                  onClick={() => commitUpdate({ ...draft, effect: eff.id })}
                  style={{
                    textAlign: 'left',
                    padding: '11px 13px',
                    borderRadius: 'var(--radius-md)',
                    border: isActive
                      ? '1px solid var(--md-primary)'
                      : '1px solid transparent',
                    background: isActive
                      ? 'var(--md-primary-container)'
                      : 'var(--md-surface-container-lowest)',
                    color: isActive
                      ? 'var(--md-on-primary-container)'
                      : 'var(--md-on-surface)',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                    transition: 'background 0.14s ease, border-color 0.14s ease',
                  }}
                >
                  <span style={{ fontSize: 13.5, fontWeight: 600 }}>{eff.zhName}</span>
                  <span style={{ fontSize: 11.5, opacity: 0.78, lineHeight: 1.38 }}>
                    {eff.desc}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
