import React, { useEffect, useMemo, useState } from 'react';
import { Keyboard, Layers, Search, Sliders, Sparkles } from 'lucide-react';
import { MG65_LAYER_NAMES } from '../../shared/mg65-layout';
import {
  ALL_KEYCODES,
  buildModKeycode,
  describeKeycode,
  DOM_CODE_TO_QMK,
  type KeyCategory,
} from '../../shared/keycodes';
import type { KeyboardSnapshot, MgModelSpec, ThemeMode } from '../../shared/types';
import { KeyboardCanvas, type SelectedTarget } from './KeyboardCanvas';

interface KeymapViewProps {
  model: MgModelSpec;
  theme: ThemeMode;
  snapshot: KeyboardSnapshot | null;
  connected: boolean;
  onAssignKey: (layer: number, row: number, col: number, keycode: number) => Promise<void>;
  onAssignEncoder: (layer: number, clockwise: boolean, keycode: number) => Promise<void>;
}

const CATEGORY_TABS: Array<{ id: KeyCategory | 'combo'; label: string }> = [
  { id: 'basic', label: '基础按键' },
  { id: 'iqunix', label: 'IQUNIX 专属' },
  { id: 'media', label: '多媒体 / 系统' },
  { id: 'layer', label: '层切换' },
  { id: 'lighting', label: '灯光控制' },
  { id: 'macro', label: '宏 M0–M15' },
  { id: 'combo', label: '组合键 / 高级' },
];

export const KeymapView: React.FC<KeymapViewProps> = ({
  model,
  theme,
  snapshot,
  connected,
  onAssignKey,
  onAssignEncoder,
}) => {
  const [activeLayer, setActiveLayer] = useState(0);
  const [selected, setSelected] = useState<SelectedTarget>(null);
  const [category, setCategory] = useState<KeyCategory | 'combo'>('basic');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setSelected(null);
  }, [model.id]);

  const [modCtrl, setModCtrl] = useState(true);
  const [modShift, setModShift] = useState(false);
  const [modAlt, setModAlt] = useState(false);
  const [modGui, setModGui] = useState(false);
  const [comboBaseCode, setComboBaseCode] = useState(0x06);
  const [rawHex, setRawHex] = useState('0x0004');
  const [capturingKey, setCapturingKey] = useState(false);

  const layerKeymap = snapshot?.keymaps[activeLayer] ?? null;
  const encoderMapping =
    snapshot?.encodersById?.[model.encoderId]?.[activeLayer] ??
    snapshot?.encoders[activeLayer] ??
    null;

  const selectedCode = useMemo(() => {
    if (!selected || !snapshot) return null;
    if (selected.type === 'key') {
      return snapshot.keymaps[activeLayer]?.[selected.key.row]?.[selected.key.col] ?? 0;
    }
    return encoderMapping ? (selected.direction === 'cw' ? encoderMapping.cw : encoderMapping.ccw) : 0;
  }, [selected, snapshot, activeLayer, encoderMapping]);

  const selectedInfo =
    selectedCode !== null ? describeKeycode(selectedCode, model.customKeycodes) : null;

  const modelAllKeycodes = useMemo(() => {
    const nonCustom = ALL_KEYCODES.filter((k) => k.category !== 'iqunix');
    const customMapped = model.customKeycodes.map((c) => ({
      code: c.code,
      qmk: c.shortName,
      label: c.zhShort,
      subLabel: 'IQ',
      title: `${c.zhName} — ${c.description}`,
      category: 'iqunix' as KeyCategory,
    }));
    return [...nonCustom, ...customMapped];
  }, [model.customKeycodes]);

  const filteredKeycodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return modelAllKeycodes.filter(
        (k) =>
          k.label.toLowerCase().includes(q) ||
          k.qmk.toLowerCase().includes(q) ||
          k.title.toLowerCase().includes(q),
      );
    }
    if (category === 'combo') {
      return modelAllKeycodes.filter((k) => k.category === 'special');
    }
    return modelAllKeycodes.filter((k) => k.category === category);
  }, [category, search, modelAllKeycodes]);

  const basicOnly = useMemo(
    () => ALL_KEYCODES.filter((k) => k.category === 'basic' && k.code >= 0x04 && k.code <= 0xe7),
    [],
  );

  const handleAssign = async (code: number) => {
    if (!selected || !connected || busy) return;
    setBusy(true);
    try {
      if (selected.type === 'key') {
        await onAssignKey(activeLayer, selected.key.row, selected.key.col, code);
      } else {
        await onAssignEncoder(activeLayer, selected.direction === 'cw', code);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleComboCapture = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!capturingKey) return;
    e.preventDefault();
    e.stopPropagation();
    const mapped = DOM_CODE_TO_QMK[e.code];
    if (mapped && mapped < 0xe0) {
      setComboBaseCode(mapped);
      setModCtrl(e.ctrlKey);
      setModShift(e.shiftKey);
      setModAlt(e.altKey);
      setModGui(e.metaKey);
      setCapturingKey(false);
    }
  };

  const builtComboCode = buildModKeycode(
    { ctrl: modCtrl, shift: modShift, alt: modAlt, gui: modGui },
    comboBaseCode,
  );
  const builtComboInfo = describeKeycode(builtComboCode);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Layer Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Layers size={17} color="var(--md-primary)" />
          <div className="segmented-track">
            {MG65_LAYER_NAMES.slice(0, snapshot?.layers ?? 4).map((l) => (
              <button
                key={l.index}
                type="button"
                onClick={() => setActiveLayer(l.index)}
                className={`segmented-btn ${activeLayer === l.index ? 'active' : ''}`}
              >
                L{l.index} · {l.label}
              </button>
            ))}
          </div>
        </div>

        <span style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
          {MG65_LAYER_NAMES[activeLayer]?.desc}
        </span>
      </div>

      {/* Calm Tactile MG Series Canvas (no rainbow glow here) */}
      <KeyboardCanvas
        model={model}
        theme={theme}
        layerKeymap={layerKeymap}
        encoderMapping={encoderMapping}
        activeLayer={activeLayer}
        selectedTarget={selected}
        onSelectTarget={setSelected}
        liveLighting={false}
      />

      {/* Key Picker Panel */}
      <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            paddingBottom: 14,
            borderBottom: '1px solid var(--md-outline-variant)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Keyboard size={17} color="var(--md-primary)" />
            {selected ? (
              <>
                <span style={{ fontSize: 14, fontWeight: 600 }}>
                  {selected.type === 'key'
                    ? `已选中 [${selected.key.defaultHint}] · 矩阵 ${selected.key.row},${selected.key.col}`
                    : `已选中音量滚轮 ${selected.direction === 'cw' ? '▲ 向上滚动 (CW)' : '▼ 向下滚动 (CCW)'}`}
                </span>
                {selectedInfo && (
                  <span className="chip chip-online" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5 }}>
                    {selectedInfo.label} · {selectedInfo.qmk} · 0x
                    {(selectedCode ?? 0).toString(16).toUpperCase().padStart(4, '0')}
                  </span>
                )}
              </>
            ) : (
              <span style={{ fontSize: 13.5, color: 'var(--md-on-surface-variant)' }}>
                点击上方任意按键或右上角旋钮，再在下方选择新功能即可实时写入
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {selected && (
              <>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!connected || busy}
                  onClick={() => void handleAssign(0x0001)}
                >
                  设为透明 (▽)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!connected || busy}
                  onClick={() => void handleAssign(0x0000)}
                >
                  禁用此键
                </button>
              </>
            )}
            <div style={{ position: 'relative' }}>
              <Search
                size={14}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--md-on-surface-muted)',
                }}
              />
              <input
                className="input-field"
                style={{ paddingLeft: 32, width: 200, height: 32, borderRadius: 'var(--radius-pill)' }}
                placeholder="搜索键名或功能..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Material 3 Filter Chips */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CATEGORY_TABS.map((t) => {
            const active = !search && category === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory(t.id);
                }}
                className={`btn btn-sm ${active ? 'btn-tonal' : ''}`}
                style={{
                  fontWeight: active ? 600 : 500,
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* IQUNIX Custom Keycodes */}
        {!search && category === 'iqunix' && (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
              gap: 10,
            }}
          >
            {model.customKeycodes.map((c) => (
              <button
                key={c.code}
                type="button"
                disabled={!selected || !connected || busy}
                onClick={() => void handleAssign(c.code)}
                className="m3-outlined"
                style={{
                  textAlign: 'left',
                  cursor: selected && connected ? 'pointer' : 'not-allowed',
                  opacity: selected && connected ? 1 : 0.6,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--md-on-surface)' }}>
                    {c.zhName}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--md-primary)',
                    }}
                  >
                    0x{c.code.toString(16).toUpperCase()}
                  </span>
                </div>
                <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', lineHeight: 1.4 }}>
                  {c.description}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Combo Shortcut Builder + Raw Hex */}
        {!search && category === 'combo' && (
          <div
            className="m3-subpanel"
            style={{
              display: 'grid',
              gridTemplateColumns: '1.35fr 1fr',
              gap: 16,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                <Sparkles size={15} color="var(--md-primary)" />
                单键触发组合快捷键
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                {[
                  { label: window.mg65?.platform === 'darwin' ? '⌃ Ctrl' : 'Ctrl', val: modCtrl, set: setModCtrl },
                  { label: window.mg65?.platform === 'darwin' ? '⇧ Shift' : 'Shift', val: modShift, set: setModShift },
                  { label: window.mg65?.platform === 'darwin' ? '⌥ Opt' : 'Alt', val: modAlt, set: setModAlt },
                  { label: window.mg65?.platform === 'darwin' ? '⌘ Cmd' : 'Win', val: modGui, set: setModGui },
                ].map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    className={`btn btn-sm ${m.val ? 'btn-primary' : ''}`}
                    onClick={() => m.set(!m.val)}
                  >
                    {m.label}
                  </button>
                ))}
                <span style={{ color: 'var(--md-on-surface-muted)' }}>+</span>
                <select
                  className="input-field"
                  style={{ height: 30, width: 116 }}
                  value={comboBaseCode}
                  onChange={(e) => setComboBaseCode(Number(e.target.value))}
                >
                  {basicOnly.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.label} ({b.qmk})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={`btn btn-sm ${capturingKey ? 'btn-tonal' : ''}`}
                  onClick={() => setCapturingKey((v) => !v)}
                  onKeyDown={handleComboCapture}
                >
                  {capturingKey ? '请按下组合键...' : '键盘捕获'}
                </button>
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!selected || !connected || busy}
                  onClick={() => void handleAssign(builtComboCode)}
                >
                  写入组合键：{builtComboInfo.label} (0x
                  {builtComboCode.toString(16).toUpperCase().padStart(4, '0')})
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                paddingLeft: 16,
                borderLeft: '1px solid var(--md-outline-variant)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 600 }}>
                <Sliders size={15} color="var(--md-primary)" />
                直接写入 16-bit 原始键码
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  className="input-field"
                  style={{ width: 120, height: 32, fontFamily: 'var(--font-mono)' }}
                  value={rawHex}
                  onChange={(e) => setRawHex(e.target.value)}
                  placeholder="0x0004"
                />
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={!selected || !connected || busy}
                  onClick={() => {
                    const parsed = parseInt(rawHex.trim(), 16);
                    if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 0xffff) {
                      void handleAssign(parsed);
                    }
                  }}
                >
                  写入键码
                </button>
              </div>
              <span style={{ fontSize: 11.5, color: 'var(--md-on-surface-muted)' }}>
                支持任意标准 QMK / VIA v11 十六进制键值（如 0x5221 为 MO(1)）
              </span>
            </div>
          </div>
        )}

        {/* Keycode Grid */}
        {(search || category !== 'iqunix') && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {filteredKeycodes.map((k) => (
              <button
                key={`${k.category}-${k.code}`}
                type="button"
                title={`${k.title} (${k.qmk} · 0x${k.code.toString(16).toUpperCase().padStart(4, '0')})`}
                disabled={!selected || !connected || busy}
                onClick={() => void handleAssign(k.code)}
                className="picker-key"
                style={{
                  opacity: selected && connected ? 1 : 0.55,
                  cursor: selected && connected ? 'pointer' : 'not-allowed',
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 600 }}>{k.label}</span>
                <span
                  style={{
                    fontSize: 9.5,
                    color: 'var(--md-on-surface-muted)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {k.qmk}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
