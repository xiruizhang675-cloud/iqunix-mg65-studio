import React, { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Moon,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { MG65_LIGHTING_EFFECTS } from '../../shared/mg65-layout';
import type {
  KeyboardSnapshot,
  LightingSceneId,
  LightingState,
  MgModelSpec,
  ThemeMode,
} from '../../shared/types';
import { REACTIVE_EFFECTS } from '../utils/lighting-engine';
import { KeyboardCanvas } from './KeyboardCanvas';

interface LightingViewProps {
  model: MgModelSpec;
  theme: ThemeMode;
  snapshot: KeyboardSnapshot | null;
  connected: boolean;
  savedScene?: LightingSceneId;
  savedShowcaseLighting?: { brightness: number; speed: number };
  savedCustomLighting?: LightingState;
  onUpdateLighting: (lighting: LightingState, save?: boolean) => Promise<void>;
  onUpdateLightingPrefs: (patch: {
    lightingScene?: LightingSceneId;
    showcaseLighting?: { brightness: number; speed: number };
    customLighting?: LightingState;
  }) => Promise<void>;
}

const STREAM_INTERVAL_MS = 55;

const SHOWCASE_EFFECT_ID = 1; // WAVE_MODE (彩虹波浪)
const DEFAULT_SHOWCASE_TUNE = {
  brightness: 5,
  speed: 2,
} as const;

const DEFAULT_LIGHTING: LightingState = {
  brightness: 5,
  effect: 17,
  speed: 2,
  hue: 0,
  saturation: 255,
};

const LIGHTING_SHORTCUTS: Array<{ label: string; keys: [string, string] }> = [
  { label: '背光开 / 关', keys: ['Fn', 'Z'] },
  { label: '背光模式切换', keys: ['Fn', 'Enter'] },
  { label: '背光颜色切换', keys: ['Fn', '右 Shift'] },
  { label: '背光亮度 +', keys: ['Fn', 'C'] },
  { label: '背光亮度 -', keys: ['Fn', 'X'] },
  { label: '光效加速', keys: ['Fn', 'N'] },
  { label: '光效减速', keys: ['Fn', 'V'] },
  { label: 'Logo 灯效切换', keys: ['Fn', '['] },
  { label: 'Logo 颜色切换', keys: ['Fn', ']'] },
];

function isShowcaseState(
  l: LightingState,
  tune: { brightness: number; speed: number },
): boolean {
  return (
    l.effect === SHOWCASE_EFFECT_ID &&
    l.brightness === tune.brightness &&
    l.speed === tune.speed
  );
}

function inferScene(
  lighting: LightingState,
  showcaseTune: { brightness: number; speed: number },
  preferred?: LightingSceneId,
): LightingSceneId {
  if (preferred === 'custom') return 'custom';
  if (lighting.effect === 0) return 'quiet';
  if (isShowcaseState(lighting, showcaseTune)) return 'showcase';
  return 'custom';
}

function sameLightingCore(a: LightingState, b: LightingState): boolean {
  return a.effect === b.effect && a.brightness === b.brightness && a.speed === b.speed;
}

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
  savedScene,
  savedShowcaseLighting,
  savedCustomLighting,
  onUpdateLighting,
  onUpdateLightingPrefs,
}) => {
  const initialLighting = snapshot?.lighting ?? DEFAULT_LIGHTING;
  const initialShowcaseTune = savedShowcaseLighting ?? { ...DEFAULT_SHOWCASE_TUNE };
  const [draft, setDraft] = useState<LightingState>(initialLighting);
  const [showcaseTune, setShowcaseTune] = useState<{ brightness: number; speed: number }>(
    initialShowcaseTune,
  );
  const [scene, setScene] = useState<LightingSceneId>(() =>
    inferScene(initialLighting, initialShowcaseTune, savedScene),
  );
  const [customMemory, setCustomMemory] = useState<LightingState | undefined>(
    savedCustomLighting,
  );
  const [syncing, setSyncing] = useState(false);

  const interactingRef = useRef(false);
  const lastStreamAtRef = useRef(0);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightCountRef = useRef(0);
  const sceneRef = useRef<LightingSceneId>(scene);
  sceneRef.current = scene;
  const showcaseTuneRef = useRef(showcaseTune);
  showcaseTuneRef.current = showcaseTune;

  useEffect(() => {
    if (savedShowcaseLighting) {
      setShowcaseTune(savedShowcaseLighting);
    }
  }, [savedShowcaseLighting]);

  useEffect(() => {
    if (savedCustomLighting) {
      setCustomMemory(savedCustomLighting);
    }
  }, [savedCustomLighting]);

  useEffect(() => {
    if (snapshot?.lighting && !interactingRef.current && inFlightCountRef.current === 0) {
      setDraft(snapshot.lighting);
      const curScene = sceneRef.current;
      const curShowcase = showcaseTuneRef.current;
      // Keep user's scene if hardware matches it; otherwise reflect real hardware state
      if (
        (curScene === 'quiet' && snapshot.lighting.effect !== 0) ||
        (curScene === 'showcase' && !isShowcaseState(snapshot.lighting, curShowcase))
      ) {
        setScene(inferScene(snapshot.lighting, curShowcase));
      }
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

  const streamLighting = (next: LightingState) => {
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

  const streamCustomUpdate = (next: LightingState) => {
    setCustomMemory(next);
    streamLighting(next);
  };

  const streamShowcaseUpdate = (patch: Partial<{ brightness: number; speed: number }>) => {
    const nextTune = { ...showcaseTune, ...patch };
    setShowcaseTune(nextTune);
    streamLighting({
      ...draft,
      effect: SHOWCASE_EFFECT_ID,
      brightness: nextTune.brightness,
      speed: nextTune.speed,
    });
  };

  const commitLighting = (next: LightingState) => {
    interactingRef.current = false;
    if (pendingTimerRef.current) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    setDraft(next);
    dispatchLighting(next, true);
  };

  const commitCustomUpdate = (next: LightingState) => {
    setCustomMemory(next);
    commitLighting(next);
    void onUpdateLightingPrefs({ lightingScene: 'custom', customLighting: next });
  };

  const commitShowcaseUpdate = (patch: Partial<{ brightness: number; speed: number }>) => {
    const nextTune = { ...showcaseTune, ...patch };
    setShowcaseTune(nextTune);
    commitLighting({
      ...draft,
      effect: SHOWCASE_EFFECT_ID,
      brightness: nextTune.brightness,
      speed: nextTune.speed,
    });
    void onUpdateLightingPrefs({ lightingScene: 'showcase', showcaseLighting: nextTune });
  };

  const handleSelectScene = (nextScene: LightingSceneId) => {
    if (nextScene === scene) {
      // Allow clicking the active preset card again to force-resync hardware
      if (nextScene === 'showcase') {
        commitLighting({
          ...draft,
          effect: SHOWCASE_EFFECT_ID,
          brightness: showcaseTune.brightness,
          speed: showcaseTune.speed,
        });
      } else if (nextScene === 'quiet') {
        commitLighting({
          ...draft,
          effect: 0,
        });
      }
      return;
    }

    // Preserve current non-preset lighting as custom memory when leaving custom
    let nextMemory = customMemory;
    if (
      scene === 'custom' &&
      !nextMemory &&
      draft.effect !== 0 &&
      !isShowcaseState(draft, showcaseTune)
    ) {
      nextMemory = draft;
      setCustomMemory(draft);
    }

    setScene(nextScene);

    if (nextScene === 'showcase') {
      const next: LightingState = {
        ...draft,
        effect: SHOWCASE_EFFECT_ID,
        brightness: showcaseTune.brightness,
        speed: showcaseTune.speed,
      };
      commitLighting(next);
      void onUpdateLightingPrefs({
        lightingScene: 'showcase',
        showcaseLighting: showcaseTune,
        ...(nextMemory ? { customLighting: nextMemory } : {}),
      });
      return;
    }

    if (nextScene === 'quiet') {
      const next: LightingState = {
        ...draft,
        effect: 0,
      };
      commitLighting(next);
      void onUpdateLightingPrefs({
        lightingScene: 'quiet',
        ...(nextMemory ? { customLighting: nextMemory } : {}),
      });
      return;
    }

    // Switching to 'custom': expand workbench and restore remembered custom lighting if any
    if (nextMemory && !sameLightingCore(nextMemory, draft)) {
      commitLighting(nextMemory);
    }
    void onUpdateLightingPrefs({ lightingScene: 'custom' });
  };

  const activeEffect =
    MG65_LIGHTING_EFFECTS.find((e) => e.id === draft.effect) ?? MG65_LIGHTING_EFFECTS[0];

  const rememberedEffectName = customMemory
    ? MG65_LIGHTING_EFFECTS.find((e) => e.id === customMemory.effect)?.zhName
    : undefined;

  const isOff = draft.effect === 0;
  const isReactive = REACTIVE_EFFECTS.has(draft.effect);

  const sceneOptions: Array<{
    id: LightingSceneId;
    title: string;
    desc: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'showcase',
      title: '炫酷桌搭',
      desc: `彩虹波浪 · 亮度 ${showcaseTune.brightness}/9 · 速率 ${showcaseTune.speed}/4`,
      icon: <Sparkles size={16} />,
    },
    {
      id: 'quiet',
      title: '安静编码',
      desc: '关闭键盘背光，专注无打扰',
      icon: <Moon size={16} />,
    },
    {
      id: 'custom',
      title: '自定义',
      desc: rememberedEffectName
        ? `自由调节 · 已记忆「${rememberedEffectName}」`
        : '展开 19 种灯效与亮度 / 速率微调',
      icon: <SlidersHorizontal size={16} />,
    },
  ];

  const renderShortcutRow = (item: { label: string; keys: [string, string] }) => (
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
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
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

      {/* Three Lighting Scene Modes */}
      <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <span style={{ fontSize: 15, fontWeight: 600 }}>灯光场景</span>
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

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: 10,
          }}
        >
          {sceneOptions.map((opt) => {
            const active = scene === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectScene(opt.id)}
                style={{
                  textAlign: 'left',
                  padding: '13px 15px',
                  borderRadius: 'var(--radius-md)',
                  border: active
                    ? '1px solid var(--md-primary)'
                    : '1px solid var(--md-outline-variant)',
                  background: active
                    ? 'var(--md-primary-container)'
                    : 'var(--md-surface-container-lowest)',
                  color: active
                    ? 'var(--md-on-primary-container)'
                    : 'var(--md-on-surface)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  transition: 'background 0.14s ease, border-color 0.14s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      display: 'inline-flex',
                      color: active ? 'var(--md-primary)' : 'var(--md-on-surface-variant)',
                    }}
                  >
                    {opt.icon}
                  </span>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{opt.title}</span>
                </div>
                <span style={{ fontSize: 12, opacity: 0.78, lineHeight: 1.4 }}>{opt.desc}</span>
              </button>
            );
          })}
        </div>

        {/* Showcase Quick-Tune Bar: Brightness & Speed right inside the Scene card */}
        {scene === 'showcase' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1px 1fr',
              gap: 24,
              alignItems: 'center',
              paddingTop: 14,
              borderTop: '1px solid var(--md-outline-variant)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  color: 'var(--md-on-surface-variant)',
                  whiteSpace: 'nowrap',
                }}
              >
                <Sun size={15} color="var(--md-primary)" /> 背光亮度
              </span>
              <input
                type="range"
                min={0}
                max={9}
                step={1}
                style={{ flex: 1 }}
                value={showcaseTune.brightness}
                onChange={(e) =>
                  streamShowcaseUpdate({ brightness: Number(e.target.value) })
                }
                onPointerUp={(e) =>
                  commitShowcaseUpdate({ brightness: Number(e.currentTarget.value) })
                }
                onKeyUp={(e) =>
                  commitShowcaseUpdate({ brightness: Number(e.currentTarget.value) })
                }
              />
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  minWidth: 38,
                  textAlign: 'right',
                }}
              >
                {showcaseTune.brightness} / 9
              </span>
            </div>

            <div style={{ height: 22, background: 'var(--md-outline-variant)' }} />

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  color: 'var(--md-on-surface-variant)',
                  whiteSpace: 'nowrap',
                }}
              >
                <Zap size={15} color="var(--md-primary)" /> 动态速率
              </span>
              <input
                type="range"
                min={0}
                max={4}
                step={1}
                style={{ flex: 1 }}
                value={showcaseTune.speed}
                onChange={(e) => streamShowcaseUpdate({ speed: Number(e.target.value) })}
                onPointerUp={(e) =>
                  commitShowcaseUpdate({ speed: Number(e.currentTarget.value) })
                }
                onKeyUp={(e) =>
                  commitShowcaseUpdate({ speed: Number(e.currentTarget.value) })
                }
              />
              <span
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  minWidth: 38,
                  textAlign: 'right',
                }}
              >
                {showcaseTune.speed} / 4
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Progressive Disclosure: Compact Shortcuts in Preset Modes, Full Workbench in Custom Mode */}
      {scene !== 'custom' ? (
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
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 14,
                fontWeight: 600,
                color: 'var(--md-on-surface)',
              }}
            >
              <Keyboard size={15} color="var(--md-primary)" />
              键盘灯光快捷键
            </span>
            <span style={{ fontSize: 12, color: 'var(--md-on-surface-muted)' }}>
              Logo 灯受固件协议限制暂不支持软件直控，请短按{' '}
              <kbd style={{ ...kbdStyle, height: 20, fontSize: 10.5 }}>Fn</kbd> +{' '}
              <kbd style={{ ...kbdStyle, height: 20, fontSize: 10.5 }}>[</kbd> 同步切换
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '10px 26px',
            }}
          >
            {LIGHTING_SHORTCUTS.map(renderShortcutRow)}
          </div>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '300px 1fr',
            gap: 18,
            alignItems: 'start',
          }}
        >
          {/* Left Parameter Panel — only safe, reliable hardware controls */}
          <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <SlidersHorizontal size={16} color="var(--md-primary)" />
              <span style={{ fontSize: 15, fontWeight: 600 }}>灯光调节</span>
            </div>

            {isOff ? (
              <div
                style={{
                  padding: '22px 10px',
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
                    onChange={(e) =>
                      streamCustomUpdate({ ...draft, brightness: Number(e.target.value) })
                    }
                    onPointerUp={(e) =>
                      commitCustomUpdate({ ...draft, brightness: Number(e.currentTarget.value) })
                    }
                    onKeyUp={(e) =>
                      commitCustomUpdate({ ...draft, brightness: Number(e.currentTarget.value) })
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
                      onChange={(e) =>
                        streamCustomUpdate({ ...draft, speed: Number(e.target.value) })
                      }
                      onPointerUp={(e) =>
                        commitCustomUpdate({ ...draft, speed: Number(e.currentTarget.value) })
                      }
                      onKeyUp={(e) =>
                        commitCustomUpdate({ ...draft, speed: Number(e.currentTarget.value) })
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
                {LIGHTING_SHORTCUTS.map(renderShortcutRow)}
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
                    onClick={() => commitCustomUpdate({ ...draft, effect: eff.id })}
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
      )}
    </div>
  );
};
