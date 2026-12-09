import React, { useEffect, useMemo, useState } from 'react';
import { Activity, RotateCcw } from 'lucide-react';
import { describeKeycode, DOM_CODE_TO_QMK } from '../../shared/keycodes';
import type { KeyboardSnapshot, MgModelSpec, ThemeMode } from '../../shared/types';
import { KeyboardCanvas } from './KeyboardCanvas';

interface TesterViewProps {
  model: MgModelSpec;
  theme: ThemeMode;
  snapshot: KeyboardSnapshot | null;
  connected: boolean;
}

export const TesterView: React.FC<TesterViewProps> = ({ model, theme, snapshot, connected }) => {
  const [pressedIds, setPressedIds] = useState<Set<string>>(new Set());
  const [testedIds, setTestedIds] = useState<Set<string>>(new Set());
  const [recentEvents, setRecentEvents] = useState<Array<{ id: number; label: string; code: string }>>([]);
  const [useHardwareMatrix, setUseHardwareMatrix] = useState(false);

  useEffect(() => {
    setPressedIds(new Set());
    setTestedIds(new Set());
  }, [model.id]);

  const qmkToKeyIds = useMemo(() => {
    const map = new Map<number, string[]>();
    const layer0 = snapshot?.keymaps[0];
    for (const k of model.allKeys) {
      const kc = layer0 ? (layer0[k.row]?.[k.col] ?? 0) : (model.factoryL0Codes[k.id] ?? 0);
      const arr = map.get(kc) ?? [];
      arr.push(k.id);
      map.set(kc, arr);
    }
    return map;
  }, [snapshot, model]);

  useEffect(() => {
    if (useHardwareMatrix) return;

    const onDown = (e: KeyboardEvent) => {
      e.preventDefault();
      const qmk = DOM_CODE_TO_QMK[e.code];
      const matched = qmk ? qmkToKeyIds.get(qmk) ?? [] : [];
      if (matched.length > 0) {
        setPressedIds((prev) => {
          const next = new Set(prev);
          matched.forEach((id) => next.add(id));
          return next;
        });
        setTestedIds((prev) => {
          const next = new Set(prev);
          matched.forEach((id) => next.add(id));
          return next;
        });
      }
      if (!e.repeat) {
        const label = qmk ? describeKeycode(qmk).label : e.key;
        setRecentEvents((prev) => [{ id: Date.now() + Math.random(), label, code: e.code }, ...prev].slice(0, 18));
      }
    };

    const onUp = (e: KeyboardEvent) => {
      const qmk = DOM_CODE_TO_QMK[e.code];
      const matched = qmk ? qmkToKeyIds.get(qmk) ?? [] : [];
      if (matched.length > 0) {
        setPressedIds((prev) => {
          const next = new Set(prev);
          matched.forEach((id) => next.delete(id));
          return next;
        });
      }
    };

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [useHardwareMatrix, qmkToKeyIds]);

  useEffect(() => {
    if (!useHardwareMatrix || !connected) return;
    let alive = true;
    const poll = async () => {
      while (alive) {
        try {
          const mat = await window.mg65.readMatrixState();
          if (!alive) break;
          const down = new Set<string>();
          for (const k of model.allKeys) {
            if (mat[k.row]?.[k.col]) {
              down.add(k.id);
            }
          }
          setPressedIds(down);
          if (down.size > 0) {
            setTestedIds((prev) => {
              const next = new Set(prev);
              down.forEach((id) => next.add(id));
              return next;
            });
          }
        } catch {
          break;
        }
        await new Promise((r) => setTimeout(r, 45));
      }
    };
    void poll();
    return () => {
      alive = false;
    };
  }, [useHardwareMatrix, connected, model]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div
        className="m3-panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Activity size={18} color="var(--md-primary)" />
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>
              {model.name} 实时按键与轴体测试（已触发 {testedIds.size} / {model.allKeys.length}）
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)' }}>
              敲击键盘任意按键验证触发，已通过测试的键位会以柔和灰绿标记
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12.5,
              color: connected ? 'var(--md-on-surface)' : 'var(--md-on-surface-muted)',
              cursor: connected ? 'pointer' : 'not-allowed',
            }}
          >
            <input
              type="checkbox"
              disabled={!connected}
              checked={useHardwareMatrix}
              onChange={(e) => {
                setPressedIds(new Set());
                setUseHardwareMatrix(e.target.checked);
              }}
            />
            直读硬件矩阵（可测 Fn 等底层键）
          </label>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              setTestedIds(new Set());
              setPressedIds(new Set());
              setRecentEvents([]);
            }}
          >
            <RotateCcw size={13} /> 重置
          </button>
        </div>
      </div>

      <KeyboardCanvas
        model={model}
        theme={theme}
        layerKeymap={snapshot?.keymaps[0] ?? null}
        encoderMapping={
          snapshot?.encodersById?.[model.encoderId]?.[0] ?? snapshot?.encoders[0] ?? null
        }
        liveLighting={false}
        pressedKeys={pressedIds}
        testedKeys={testedIds}
      />

      <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--md-on-surface-variant)' }}>
          最近触发键值记录
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, minHeight: 34 }}>
          {recentEvents.length === 0 ? (
            <span style={{ fontSize: 12.5, color: 'var(--md-on-surface-muted)' }}>
              敲击 MG65 键盘任意按键，这里会实时显示触发的键名与扫描码...
            </span>
          ) : (
            recentEvents.map((ev) => (
              <span
                key={ev.id}
                className="chip"
                style={{ fontFamily: 'var(--font-mono)', color: 'var(--md-on-surface)' }}
              >
                {ev.label} <span style={{ color: 'var(--md-on-surface-muted)' }}>({ev.code})</span>
              </span>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
