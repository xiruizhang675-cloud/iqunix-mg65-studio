import React, { useEffect, useRef, useState } from 'react';
import { Palette, Save, Sparkles, Sun, Zap } from 'lucide-react';
import { MG65_LIGHTING_EFFECTS } from '../../shared/mg65-layout';
import type { KeyboardSnapshot, LightingState, MgModelSpec, ThemeMode } from '../../shared/types';
import { hexToQmkHsv, LIGHTING_SWATCHES, qmkHsvToHex } from '../utils/color';
import { REACTIVE_EFFECTS } from '../utils/lighting-engine';
import { KeyboardCanvas } from './KeyboardCanvas';

interface LightingViewProps {
  model: MgModelSpec;
  theme: ThemeMode;
  snapshot: KeyboardSnapshot | null;
  connected: boolean;
  onUpdateLighting: (lighting: LightingState, save?: boolean) => Promise<void>;
}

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
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (snapshot?.lighting) {
      setDraft(snapshot.lighting);
    }
  }, [snapshot?.lighting]);

  const activeEffect =
    MG65_LIGHTING_EFFECTS.find((e) => e.id === draft.effect) ?? MG65_LIGHTING_EFFECTS[0];

  const applyDraft = (next: LightingState, immediate = false) => {
    setDraft(next);
    if (!connected) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (immediate) {
      void onUpdateLighting(next, true);
    } else {
      debounceRef.current = setTimeout(() => {
        void onUpdateLighting(next, true);
      }, 120);
    }
  };

  const currentHex = qmkHsvToHex(draft.hue, draft.saturation, 255);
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

      <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 18 }}>
        {/* Left Parameter Panel */}
        <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Palette size={17} color="var(--md-primary)" />
              <span style={{ fontSize: 15, fontWeight: 600 }}>光效参数</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={!connected || saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onUpdateLighting(draft, true);
                } finally {
                  setSaving(false);
                }
              }}
            >
              <Save size={13} />
              保存到键盘
            </button>
          </div>

          {/* Brightness */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--md-on-surface-variant)' }}>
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
              onChange={(e) => applyDraft({ ...draft, brightness: Number(e.target.value) })}
            />
          </div>

          {/* Speed */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              opacity: activeEffect.supportsSpeed ? 1 : 0.4,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--md-on-surface-variant)' }}>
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
              disabled={!activeEffect.supportsSpeed}
              onChange={(e) => applyDraft({ ...draft, speed: Number(e.target.value) })}
            />
          </div>

          {/* Color Controls */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              paddingTop: 14,
              borderTop: '1px solid var(--md-outline-variant)',
              opacity: activeEffect.supportsColor ? 1 : 0.4,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: 'var(--md-on-surface-variant)' }}>主光色 (HSV)</span>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  cursor: 'pointer',
                  fontSize: 12,
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--md-on-surface)',
                }}
              >
                <span>{currentHex.toUpperCase()}</span>
                <input
                  type="color"
                  value={currentHex}
                  disabled={!activeEffect.supportsColor}
                  onChange={(e) => {
                    const hsv = hexToQmkHsv(e.target.value);
                    applyDraft({ ...draft, hue: hsv.hue, saturation: hsv.saturation });
                  }}
                  style={{
                    width: 28,
                    height: 24,
                    border: '1px solid var(--md-outline)',
                    borderRadius: 6,
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--md-on-surface-muted)' }}>
                <span>色相 (Hue)</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{draft.hue}</span>
              </div>
              <input
                type="range"
                min={0}
                max={255}
                value={draft.hue}
                disabled={!activeEffect.supportsColor}
                onChange={(e) => applyDraft({ ...draft, hue: Number(e.target.value) })}
                style={{
                  background:
                    'linear-gradient(90deg, #e86b6b, #e5c46a, #7bc987, #6dc8d6, #7394e8, #c97ee0, #e86b6b)',
                }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, color: 'var(--md-on-surface-muted)' }}>
                <span>饱和度 (Saturation)</span>
                <span style={{ fontFamily: 'var(--font-mono)' }}>{draft.saturation}</span>
              </div>
              <input
                type="range"
                min={0}
                max={255}
                value={draft.saturation}
                disabled={!activeEffect.supportsColor}
                onChange={(e) => applyDraft({ ...draft, saturation: Number(e.target.value) })}
                style={{
                  background: `linear-gradient(90deg, #ffffff, ${qmkHsvToHex(draft.hue, 255, 255)})`,
                }}
              />
            </div>

            {/* Curated Soft Hardware Swatches */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
              {LIGHTING_SWATCHES.map((sw) => (
                <button
                  key={sw.name}
                  type="button"
                  disabled={!activeEffect.supportsColor}
                  onClick={() => applyDraft({ ...draft, hue: sw.hue, saturation: sw.sat }, true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    padding: '6px 7px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--md-outline-variant)',
                    background: 'var(--md-surface-container-lowest)',
                    color: 'var(--md-on-surface-variant)',
                    fontSize: 11.5,
                    cursor: 'pointer',
                  }}
                >
                  <span
                    style={{
                      width: 11,
                      height: 11,
                      borderRadius: '50%',
                      background: sw.hex,
                      border: '1px solid rgba(37, 35, 31, 0.16)',
                      flexShrink: 0,
                    }}
                  />
                  <span>{sw.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 19 Effects Selector */}
        <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={17} color="var(--md-primary)" />
              <span style={{ fontSize: 15, fontWeight: 600 }}>灯效模式</span>
              {isReactive && (
                <span className="chip chip-online" style={{ height: 24, fontSize: 11 }}>
                  交互触发型 · 点击或敲击按键试看
                </span>
              )}
            </div>
            <span style={{ fontSize: 12, color: 'var(--md-on-surface-muted)' }}>
              当前：{activeEffect.zhName}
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
                  onClick={() => applyDraft({ ...draft, effect: eff.id }, true)}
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
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: 13.5, fontWeight: 600 }}>{eff.zhName}</span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontFamily: 'var(--font-mono)',
                        opacity: 0.65,
                      }}
                    >
                      {String(eff.id).padStart(2, '0')}
                    </span>
                  </div>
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
