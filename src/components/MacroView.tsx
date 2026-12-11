import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Clock,
  Plus,
  Save,
  Square,
  Trash2,
  Type,
  Zap,
} from 'lucide-react';
import { DOM_CODE_TO_QMK, formatPlatformKeyLabel } from '../../shared/keycodes';
import { estimateMacroBytes, MAX_VIA_V11_DELAY_MS } from '../../shared/macro-codec';
import type { KeyboardSnapshot, MacroAction, MacroSlot } from '../../shared/types';

interface MacroViewProps {
  snapshot: KeyboardSnapshot | null;
  macros: MacroSlot[];
  dirty: boolean;
  connected: boolean;
  onChangeMacros: (updater: (prev: MacroSlot[]) => MacroSlot[]) => void;
  onSaveMacros: (macros: MacroSlot[]) => Promise<void>;
}

const MODIFIER_CODES = new Set([0xe0, 0xe1, 0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7]);
const META_CODES = new Set([0xe3, 0xe7]);
const CAPS_LOCK_CODE = 0x39;

export const MacroView: React.FC<MacroViewProps> = ({
  snapshot,
  macros,
  dirty,
  connected,
  onChangeMacros,
  onSaveMacros,
}) => {
  const isMac = window.mg65?.platform === 'darwin';
  const macroCount = snapshot?.macroCount ?? 16;
  const bufferSize = snapshot?.macroBufferSize ?? 512;

  const [activeIdx, setActiveIdx] = useState(0);
  const [recording, setRecording] = useState(false);
  const [recordDelays, setRecordDelays] = useState(true);
  const [textInput, setTextInput] = useState('');
  const [delayInput, setDelayInput] = useState('50');
  const [saving, setSaving] = useState(false);
  const lastEventTimeRef = useRef<number>(0);
  const heldKeysRef = useRef<number[]>([]);
  const macrosRef = useRef<MacroSlot[]>(macros);
  macrosRef.current = macros;
  const activeIdxRef = useRef<number>(activeIdx);
  activeIdxRef.current = activeIdx;
  const recordDelaysRef = useRef<boolean>(recordDelays);
  recordDelaysRef.current = recordDelays;

  const activeSlot = macros[activeIdx] ?? { index: activeIdx, actions: [] };

  const bytesUsed = useMemo(
    () => estimateMacroBytes(macros, macroCount),
    [macros, macroCount],
  );
  const usagePct = Math.min(100, Math.round((bytesUsed / bufferSize) * 100));

  const updateActiveActions = useCallback(
    (updater: (prev: MacroAction[]) => MacroAction[]) => {
      const targetIdx = activeIdxRef.current;
      onChangeMacros((prev) =>
        prev.map((m) => (m.index === targetIdx ? { ...m, actions: updater(m.actions) } : m)),
      );
    },
    [onChangeMacros],
  );

  const flushHeldKeys = useCallback((): MacroSlot[] | null => {
    const remaining = heldKeysRef.current;
    if (remaining.length === 0) return null;
    heldKeysRef.current = [];
    const ups: MacroAction[] = [...remaining].reverse().map((kc) => ({
      type: 'up',
      keycode: kc,
    }));
    const targetIdx = activeIdxRef.current;
    const flushed = macrosRef.current.map((m) =>
      m.index === targetIdx ? { ...m, actions: [...m.actions, ...ups] } : m,
    );
    updateActiveActions((prev) => [...prev, ...ups]);
    return flushed;
  }, [updateActiveActions]);

  const stopRecording = useCallback((): MacroSlot[] | null => {
    const flushed = flushHeldKeys();
    setRecording(false);
    return flushed;
  }, [flushHeldKeys]);

  // Disable native app menu accelerators (Cmd+C/V/X/A/Z/W/H/M/Q on macOS,
  // Ctrl+R/W on Windows) while recording, and always restore on stop/unmount.
  useEffect(() => {
    void window.mg65.setMacroRecordingMode(recording);
    return () => {
      if (recording) {
        void window.mg65.setMacroRecordingMode(false);
      }
    };
  }, [recording]);

  useEffect(() => {
    if (!recording) return;
    lastEventTimeRef.current = 0;
    heldKeysRef.current = [];

    const computeDelta = (now: number) => {
      const delta =
        recordDelaysRef.current && lastEventTimeRef.current > 0
          ? Math.round(now - lastEventTimeRef.current)
          : 0;
      lastEventTimeRef.current = now;
      return delta >= 15 ? Math.min(MAX_VIA_V11_DELAY_MS, delta) : 0;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      const kc = DOM_CODE_TO_QMK[e.code];
      if (!kc) return;

      const delta = computeDelta(performance.now());

      // macOS CapsLock only fires keydown on engage and keyup on disengage;
      // record it as an atomic tap so it never gets left stuck down.
      if (isMac && kc === CAPS_LOCK_CODE) {
        updateActiveActions((prev) => {
          const next = [...prev];
          if (delta > 0) next.push({ type: 'delay', ms: delta });
          next.push({ type: 'tap', keycode: CAPS_LOCK_CODE });
          return next;
        });
        return;
      }

      const alreadyHeld = heldKeysRef.current.includes(kc);
      const metaHeld = heldKeysRef.current.some((k) => META_CODES.has(k));

      if (alreadyHeld) {
        // On macOS, releasing a non-modifier while holding Cmd never fires keyup.
        // If the user presses the same key again while still holding Cmd, close
        // the previous press before starting the new one.
        if (isMac && metaHeld && !MODIFIER_CODES.has(kc)) {
          updateActiveActions((prev) => {
            const next = [...prev, { type: 'up' as const, keycode: kc }];
            if (delta > 0) next.push({ type: 'delay', ms: delta });
            next.push({ type: 'down', keycode: kc });
            return next;
          });
        }
        return;
      }

      heldKeysRef.current = [...heldKeysRef.current, kc];
      updateActiveActions((prev) => {
        const next = [...prev];
        if (delta > 0) next.push({ type: 'delay', ms: delta });
        next.push({ type: 'down', keycode: kc });
        return next;
      });
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const kc = DOM_CODE_TO_QMK[e.code];
      if (!kc) return;

      if (isMac && kc === CAPS_LOCK_CODE && !heldKeysRef.current.includes(CAPS_LOCK_CODE)) {
        const delta = computeDelta(performance.now());
        updateActiveActions((prev) => {
          const next = [...prev];
          if (delta > 0) next.push({ type: 'delay', ms: delta });
          next.push({ type: 'tap', keycode: CAPS_LOCK_CODE });
          return next;
        });
        return;
      }

      // macOS Chromium/Cocoa never dispatches keyup for non-modifier keys while
      // Meta (Command) is held. Synthesize their keyup in reverse order when
      // Command is released so macros like Cmd+C never stick the letter key down.
      if (isMac && META_CODES.has(kc)) {
        const swallowedKeys = heldKeysRef.current.filter((k) => !MODIFIER_CODES.has(k));
        const metaWasHeld = heldKeysRef.current.includes(kc);
        if (swallowedKeys.length === 0 && !metaWasHeld) return;

        const delta = computeDelta(performance.now());
        heldKeysRef.current = heldKeysRef.current.filter(
          (k) => k !== kc && MODIFIER_CODES.has(k),
        );

        updateActiveActions((prev) => {
          const next = [...prev];
          if (delta > 0) next.push({ type: 'delay', ms: delta });
          for (let i = swallowedKeys.length - 1; i >= 0; i--) {
            next.push({ type: 'up', keycode: swallowedKeys[i] });
          }
          if (metaWasHeld) {
            next.push({ type: 'up', keycode: kc });
          }
          return next;
        });
        return;
      }

      if (!heldKeysRef.current.includes(kc)) return;
      heldKeysRef.current = heldKeysRef.current.filter((k) => k !== kc);

      const delta = computeDelta(performance.now());
      updateActiveActions((prev) => {
        const next = [...prev];
        if (delta > 0) next.push({ type: 'delay', ms: delta });
        next.push({ type: 'up', keycode: kc });
        return next;
      });
    };

    const handleWindowBlur = () => {
      stopRecording();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [recording, isMac, updateActiveActions, stopRecording]);

  const addTextStep = () => {
    const clean = textInput.replace(/[^\x20-\x7e]/g, '');
    if (!clean) return;
    updateActiveActions((prev) => [...prev, { type: 'text', text: clean }]);
    setTextInput('');
  };

  const addDelayStep = () => {
    const ms = Math.max(1, Math.min(MAX_VIA_V11_DELAY_MS, parseInt(delayInput, 10) || 50));
    updateActiveActions((prev) => [...prev, { type: 'delay', ms }]);
  };

  const addPresetShortcut = (keys: number[]) => {
    updateActiveActions((prev) => [
      ...prev,
      ...keys.map((k) => ({ type: 'down' as const, keycode: k })),
      ...[...keys].reverse().map((k) => ({ type: 'up' as const, keycode: k })),
    ]);
  };

  const renderActionChip = (act: MacroAction) => {
    // Harmonious muted Morandi tones
    if (act.type === 'text') {
      return { badge: '文本', tone: '#5e737b', label: `"${act.text}"` };
    }
    if (act.type === 'delay') {
      return { badge: '延迟', tone: '#8d6e5c', label: `${act.ms} ms` };
    }
    const label = formatPlatformKeyLabel(act.keycode, isMac);
    if (act.type === 'down') return { badge: '按下', tone: '#526656', label };
    if (act.type === 'up') return { badge: '抬起', tone: '#787168', label };
    return { badge: '点按', tone: '#526656', label };
  };

  const presetShortcuts = isMac
    ? [
        { label: '+ ⌘+C', keys: [0xe3, 0x06] },
        { label: '+ ⌘+V', keys: [0xe3, 0x19] },
        { label: '+ ⌘+⇧+4', keys: [0xe3, 0xe1, 0x21] },
      ]
    : [
        { label: '+ Ctrl+C', keys: [0xe0, 0x06] },
        { label: '+ Ctrl+V', keys: [0xe0, 0x19] },
        { label: '+ Win+Shift+S', keys: [0xe3, 0xe1, 0x16] },
      ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top EEPROM Meter */}
      <div
        className="m3-panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 18,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 260 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ fontWeight: 600 }}>键盘宏存储占用</span>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                color: bytesUsed > bufferSize ? 'var(--md-error)' : 'var(--md-on-surface-variant)',
              }}
            >
              {bytesUsed} / {bufferSize} 字节 ({usagePct}%)
            </span>
          </div>
          <div
            style={{
              height: 6,
              borderRadius: 99,
              background: 'var(--md-surface-container-highest)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${usagePct}%`,
                height: '100%',
                background:
                  bytesUsed > bufferSize
                    ? 'var(--md-error)'
                    : usagePct > 85
                      ? 'var(--md-tertiary)'
                      : 'var(--md-primary)',
                transition: 'width 0.2s ease',
              }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {dirty && (
            <span style={{ fontSize: 12, color: 'var(--md-primary)', fontWeight: 500 }}>
              有未同步修改
            </span>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={!connected || saving || bytesUsed > bufferSize}
            onClick={async () => {
              const toSave = recording ? (stopRecording() ?? macros) : macros;
              setSaving(true);
              try {
                await onSaveMacros(toSave);
              } finally {
                setSaving(false);
              }
            }}
          >
            <Save size={14} />
            {saving ? '正在写入...' : '同步全部宏到键盘'}
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '214px 1fr', gap: 18 }}>
        {/* 16 Macro Slots */}
        <div className="m3-panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', padding: '2px 4px 4px', fontWeight: 600 }}>
            宏槽位 (M0 – M15)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {macros.slice(0, macroCount).map((m) => {
              const isActive = m.index === activeIdx;
              const count = m.actions.length;
              return (
                <button
                  key={m.index}
                  type="button"
                  onClick={() => {
                    stopRecording();
                    setActiveIdx(m.index);
                  }}
                  style={{
                    padding: '9px 10px',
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
                    alignItems: 'flex-start',
                    gap: 2,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                    M{m.index}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: count > 0 ? 'var(--md-primary)' : 'var(--md-on-surface-muted)',
                    }}
                  >
                    {count > 0 ? `${count} 步` : '空白'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Macro Editor */}
        <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 10,
              paddingBottom: 14,
              borderBottom: '1px solid var(--md-outline-variant)',
            }}
          >
            <div>
              <div style={{ fontSize: 15.5, fontWeight: 600 }}>编辑宏槽位 M{activeIdx}</div>
              <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                同步至键盘后，在「按键映射 → 宏 M0–M15」中绑定到任意键位即可触发
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 12.5,
                  color: 'var(--md-on-surface-variant)',
                  cursor: 'pointer',
                }}
              >
                <input
                  type="checkbox"
                  checked={recordDelays}
                  onChange={(e) => setRecordDelays(e.target.checked)}
                />
                记录间隔延迟
              </label>

              <button
                type="button"
                className={`btn btn-sm ${recording ? 'btn-danger' : 'btn-primary'}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  if (recording) {
                    stopRecording();
                  } else {
                    setRecording(true);
                  }
                }}
              >
                {recording ? <Square size={12} /> : <Circle size={12} />}
                {recording ? '停止录制...' : '实时按键录制'}
              </button>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  stopRecording();
                  updateActiveActions(() => []);
                }}
              >
                <Trash2 size={13} />
                清空
              </button>
            </div>
          </div>

          {/* Quick Add Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Type size={14} color="var(--md-on-surface-muted)" />
              <input
                className="input-field"
                style={{ width: 205, height: 32 }}
                placeholder="输入 ASCII 文本短语..."
                value={textInput}
                onFocus={() => {
                  if (recording) stopRecording();
                }}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTextStep();
                }}
              />
              <button type="button" className="btn btn-sm" onClick={addTextStep}>
                <Plus size={13} /> 文本
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Clock size={14} color="var(--md-on-surface-muted)" />
              <input
                className="input-field"
                style={{ width: 74, height: 32, fontFamily: 'var(--font-mono)' }}
                type="number"
                min={1}
                max={MAX_VIA_V11_DELAY_MS}
                value={delayInput}
                onFocus={() => {
                  if (recording) stopRecording();
                }}
                onChange={(e) => setDelayInput(e.target.value)}
              />
              <span style={{ fontSize: 12, color: 'var(--md-on-surface-muted)' }}>ms</span>
              <button type="button" className="btn btn-sm" onClick={addDelayStep}>
                <Plus size={13} /> 延迟
              </button>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
              <Zap size={14} color="var(--md-primary)" />
              {presetShortcuts.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => addPresetShortcut(preset.keys)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Recorded Sequence Timeline */}
          <div
            style={{
              minHeight: 230,
              maxHeight: 360,
              overflowY: 'auto',
              padding: 14,
              borderRadius: 'var(--radius-md)',
              background: 'var(--md-surface-container-lowest)',
              border: recording
                ? '1.5px solid var(--md-primary)'
                : '1px solid var(--md-outline-variant)',
              display: 'flex',
              flexWrap: 'wrap',
              alignContent: 'flex-start',
              gap: 8,
            }}
          >
            {activeSlot.actions.length === 0 ? (
              <div
                style={{
                  width: '100%',
                  height: 196,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--md-on-surface-muted)',
                  gap: 6,
                  fontSize: 13,
                }}
              >
                <span>当前宏槽位为空</span>
                <span style={{ fontSize: 12 }}>
                  点击上方「实时按键录制」直接敲击键盘，或添加文本、延迟与常用组合键
                </span>
              </div>
            ) : (
              activeSlot.actions.map((act, idx) => {
                const chip = renderActionChip(act);
                return (
                  <div
                    key={idx}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      padding: '6px 10px',
                      borderRadius: 'var(--radius-pill)',
                      background: 'var(--md-surface-container)',
                      fontSize: 12,
                    }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: chip.tone,
                      }}
                    >
                      {chip.badge}
                    </span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--md-on-surface)' }}>
                      {chip.label}
                    </span>
                    <button
                      type="button"
                      title="删除此步骤"
                      onClick={() =>
                        updateActiveActions((prev) => prev.filter((_, i) => i !== idx))
                      }
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: 'var(--md-on-surface-muted)',
                        cursor: 'pointer',
                        padding: 0,
                        display: 'flex',
                        fontSize: 14,
                        lineHeight: 1,
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
