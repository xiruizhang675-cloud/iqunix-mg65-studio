import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  FolderKanban,
  Keyboard,
  Minimize2,
  Moon,
  Palette,
  RefreshCw,
  Sun,
  Terminal,
  WifiOff,
} from 'lucide-react';
import type {
  DeviceStatus,
  KeyboardSnapshot,
  LightingSceneId,
  LightingState,
  MacroSlot,
  MgModelId,
  StoreData,
  ThemeMode,
} from '../shared/types';
import { getModelSpec, MG_MODEL_LIST } from '../shared/models';
import { KeymapView } from './components/KeymapView';
import { LightingView } from './components/LightingView';
import { MacroView } from './components/MacroView';
import { ProfilesView } from './components/ProfilesView';
import { TesterView } from './components/TesterView';
import appIconUrl from './assets/app-icon.png';

type TabId = 'keymap' | 'lighting' | 'macros' | 'profiles' | 'tester';

interface ToastItem {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'error';
}

const DEFAULT_STORE: StoreData = {
  settings: {
    selectedModelId: 'mg65-pro',
    theme: 'light',
    minimizeToTray: false,
    autoSwitchEnabled: false,
    activeProfileId: null,
    fallbackProfileId: null,
  },
  profiles: [],
  rules: [],
  factoryBackup: null,
};

export default function App() {
  const [tab, setTab] = useState<TabId>('keymap');
  const [status, setStatus] = useState<DeviceStatus>({
    connected: false,
    productName: 'IQUNIX MG65',
    manufacturer: 'IQUNIX',
    vid: 0x320f,
    pid: 0x5055,
    protocolVersion: 0,
  });
  const [snapshot, setSnapshot] = useState<KeyboardSnapshot | null>(null);
  const [macroDraft, setMacroDraft] = useState<MacroSlot[]>(() =>
    Array.from({ length: 16 }, (_, i) => ({ index: i, actions: [] })),
  );
  const [macrosDirty, setMacrosDirty] = useState(false);
  const [store, setStore] = useState<StoreData>(DEFAULT_STORE);
  const [connecting, setConnecting] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback((message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const connectAndSync = useCallback(async () => {
    setConnecting(true);
    try {
      const [res, storeData] = await Promise.all([
        window.mg65.connectAndRead(),
        window.mg65.getStore(),
      ]);
      setStatus(res.status);
      if (res.snapshot) {
        setSnapshot(res.snapshot);
        setMacroDraft(structuredClone(res.snapshot.macros));
        setMacrosDirty(false);
        setStore(await window.mg65.getStore());
      } else {
        setStore(storeData);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : '连接设备失败', 'error');
    } finally {
      setConnecting(false);
    }
  }, [notify]);

  useEffect(() => {
    void connectAndSync();

    const offStatus = window.mg65.onDeviceStatusChange((nextStatus) => {
      setStatus(nextStatus);
      if (nextStatus.connected) {
        notify('MG65 已自动连接', 'success');
      } else {
        notify('MG65 USB 连接已断开', 'info');
      }
    });

    const offSnap = window.mg65.onSnapshotUpdated((nextSnap) => {
      setSnapshot(nextSnap);
      setMacroDraft(structuredClone(nextSnap.macros));
      setMacrosDirty(false);
      void window.mg65.getStore().then(setStore);
    });

    const offAuto = window.mg65.onAutoSwitchTriggered((info) => {
      notify(`检测到 ${info.processName}，已自动切换为「${info.profileName}」`, 'success');
      void window.mg65.getStore().then(setStore);
    });

    return () => {
      offStatus();
      offSnap();
      offAuto();
    };
  }, [connectAndSync, notify]);

  const handleAssignKey = async (layer: number, row: number, col: number, keycode: number) => {
    try {
      await window.mg65.setKeycode(layer, row, col, keycode);
      setSnapshot((prev) => {
        if (!prev) return prev;
        const nextMaps = structuredClone(prev.keymaps);
        nextMaps[layer][row][col] = keycode;
        return { ...prev, keymaps: nextMaps };
      });
      notify('按键映射已实时写入键盘', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '写入按键失败', 'error');
    }
  };

  const activeModel = getModelSpec(store.settings.selectedModelId);
  const theme: ThemeMode = store.settings.theme ?? 'light';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const handleToggleTheme = async () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    await window.mg65.setWindowTheme(next);
    const updated = await window.mg65.updateSettings({ theme: next });
    setStore(updated);
  };

  const handleModelChange = async (modelId: MgModelId) => {
    const updated = await window.mg65.updateSettings({ selectedModelId: modelId });
    setStore(updated);
    const spec = getModelSpec(modelId);
    notify(`已切换键盘模型为 ${spec.name}（${spec.subtitle}）`, 'info');
  };

  const handleAssignEncoder = async (layer: number, clockwise: boolean, keycode: number) => {
    const encId = activeModel.encoderId;
    try {
      await window.mg65.setEncoder(layer, encId, clockwise, keycode);
      setSnapshot((prev) => {
        if (!prev) return prev;
        const nextEnc = structuredClone(prev.encoders);
        if (nextEnc[layer]) {
          if (clockwise) nextEnc[layer].cw = keycode;
          else nextEnc[layer].ccw = keycode;
        }
        const nextById = prev.encodersById ? structuredClone(prev.encodersById) : undefined;
        if (nextById?.[encId]?.[layer]) {
          if (clockwise) nextById[encId][layer].cw = keycode;
          else nextById[encId][layer].ccw = keycode;
        }
        return { ...prev, encoders: nextEnc, encodersById: nextById };
      });
      notify(`滚轮${clockwise ? '向上滚动 (CW)' : '向下滚动 (CCW)'}功能已更新`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '写入滚轮失败', 'error');
    }
  };

  const handleUpdateLighting = async (lighting: LightingState, save = true) => {
    try {
      await window.mg65.setLighting(lighting, save);
      setSnapshot((prev) => (prev ? { ...prev, lighting } : prev));
    } catch (err) {
      notify(err instanceof Error ? err.message : '更新灯效失败', 'error');
    }
  };

  const handleUpdateLightingPrefs = useCallback(
    async (patch: {
      lightingScene?: LightingSceneId;
      showcaseLighting?: { brightness: number; speed: number };
      customLighting?: LightingState;
    }) => {
      try {
        const updated = await window.mg65.updateSettings(patch);
        setStore(updated);
      } catch {
        // ignore persistence error
      }
    },
    [],
  );

  const handleChangeMacroDraft = useCallback((updater: (prev: MacroSlot[]) => MacroSlot[]) => {
    setMacroDraft((prev) => updater(prev));
    setMacrosDirty(true);
  }, []);

  const handleSaveMacros = async (macros: MacroSlot[]) => {
    try {
      const res = await window.mg65.setMacros(macros);
      const cloned = structuredClone(macros);
      setSnapshot((prev) => (prev ? { ...prev, macros: cloned } : prev));
      setMacroDraft(cloned);
      setMacrosDirty(false);
      notify(`全部宏已同步至键盘 (${res.bytesUsed}/${res.bufferSize} 字节)`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '写入宏失败', 'error');
    }
  };

  const handleApplyProfile = async (id: string) => {
    try {
      const snap = await window.mg65.applyProfile(id, {
        applyKeymap: true,
        applyLighting: true,
        applyMacros: true,
      });
      setSnapshot(snap);
      setMacroDraft(structuredClone(snap.macros));
      setMacrosDirty(false);
      const nextStore = await window.mg65.getStore();
      setStore(nextStore);
      const p = nextStore.profiles.find((item) => item.id === id);
      notify(`已将方案「${p?.name ?? ''}」应用至 MG65`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '应用方案失败', 'error');
    }
  };

  const handleRestoreFactory = async () => {
    try {
      const snap = await window.mg65.restoreFactoryBackup();
      setSnapshot(snap);
      setMacroDraft(structuredClone(snap.macros));
      setMacrosDirty(false);
      notify('已恢复首次连接时备份的出厂配置', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : '恢复出厂备份失败', 'error');
    }
  };

  const activeProfile = store.profiles.find((p) => p.id === store.settings.activeProfileId);

  const navItems: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'keymap', label: '按键映射', icon: <Keyboard size={18} strokeWidth={1.8} /> },
    { id: 'lighting', label: '键盘灯效', icon: <Palette size={18} strokeWidth={1.8} /> },
    { id: 'macros', label: '宏录制', icon: <Terminal size={18} strokeWidth={1.8} /> },
    { id: 'profiles', label: '配置方案', icon: <FolderKanban size={18} strokeWidth={1.8} /> },
    { id: 'tester', label: '按键测试', icon: <Activity size={18} strokeWidth={1.8} /> },
  ];

  const isMac = window.mg65?.platform === 'darwin';

  return (
    <div className={`app-shell ${isMac ? 'platform-mac' : ''}`}>
      {/* Top App Bar */}
      <header className="titlebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <img
            src={appIconUrl}
            alt="Magi Studio"
            style={{
              width: 28,
              height: 28,
              objectFit: 'contain',
              display: 'block',
            }}
          />
          <span style={{ fontSize: 14.5, fontWeight: 600, letterSpacing: '-0.01em' }}>
            Magi Studio
          </span>
          <select
            className="input-field no-drag"
            title="选择当前键盘型号（标准版无右侧滚轮/X键栏，Pro版含右侧栏）"
            value={activeModel.id}
            onChange={(e) => void handleModelChange(e.target.value as MgModelId)}
            style={{
              height: 28,
              padding: '0 10px',
              borderRadius: 'var(--radius-pill)',
              fontSize: 12,
              fontWeight: 600,
              background: 'var(--md-primary-container)',
              color: 'var(--md-on-primary-container)',
              borderColor: 'transparent',
              cursor: 'pointer',
            }}
          >
            {MG_MODEL_LIST.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} ({m.hasProSidebar ? 'Pro' : '标准版'})
              </option>
            ))}
          </select>
        </div>

        <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {activeProfile && (
            <span className="chip">
              <span className="dot" style={{ background: activeProfile.color }} />
              {activeProfile.name}
            </span>
          )}

          <span className={`chip ${status.connected ? 'chip-online' : 'chip-offline'}`}>
            <span className="dot" />
            {status.connected
              ? `USB 已连接 · VIA v${status.protocolVersion}`
              : '未连接 USB'}
          </span>

          <button
            type="button"
            className="btn btn-sm"
            title={theme === 'dark' ? '切换至白天模式' : '切换至深夜模式'}
            onClick={() => void handleToggleTheme()}
          >
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
            {theme === 'dark' ? '白天' : '深夜'}
          </button>

          <button
            type="button"
            className="btn btn-sm"
            disabled={connecting}
            onClick={() => void connectAndSync()}
          >
            <RefreshCw size={13} className={connecting ? 'spin' : ''} />
            {connecting ? '同步中' : '重新同步'}
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            title={isMac ? '收起到顶部菜单栏' : '收起到系统托盘'}
            onClick={() => void window.mg65.minimizeToTray()}
          >
            <Minimize2 size={14} />
          </button>
        </div>
      </header>

      <div className="app-body">
        {/* Material 3 Navigation Rail */}
        <aside className="nav-rail">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${tab === item.id ? 'active' : ''}`}
              onClick={() => setTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}

          <div
            style={{
              marginTop: 'auto',
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--md-surface-container)',
              fontSize: 11.5,
              color: 'var(--md-on-surface-variant)',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
            }}
          >
            <div style={{ fontWeight: 600, color: 'var(--md-on-surface)', marginBottom: 2 }}>
              {activeModel.name}
            </div>
            <div style={{ fontSize: 11 }}>{activeModel.subtitle}</div>
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10.5 }}>VID 0x320F · PID 0x5055</div>
            <div style={{ fontSize: 11 }}>
              应用联动：{store.settings.autoSwitchEnabled ? '已开启' : '未开启'}
            </div>
          </div>
        </aside>

        {/* Workspace */}
        <main className="workspace">
          {!status.connected && (
            <div
              style={{
                padding: '10px 28px',
                background: 'var(--md-tertiary-container)',
                color: 'var(--md-on-tertiary-container)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12.5,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <WifiOff size={15} />
                <span>
                  未检测到 MG 系列 USB 连接（请通过数据线连接并按 Fn+T 切至有线模式）。后台会自动重试连接，您也可在顶部切换任意型号离线预览或编辑本地方案。
                </span>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void connectAndSync()}
              >
                立即重试
              </button>
            </div>
          )}

          <div className="view-scroll">
            {tab === 'keymap' && (
              <KeymapView
                model={activeModel}
                theme={theme}
                snapshot={snapshot}
                connected={status.connected}
                onAssignKey={handleAssignKey}
                onAssignEncoder={handleAssignEncoder}
              />
            )}
            {tab === 'lighting' && (
              <LightingView
                model={activeModel}
                theme={theme}
                snapshot={snapshot}
                connected={status.connected}
                savedScene={store.settings.lightingScene}
                savedShowcaseLighting={store.settings.showcaseLighting}
                savedCustomLighting={store.settings.customLighting}
                onUpdateLighting={handleUpdateLighting}
                onUpdateLightingPrefs={handleUpdateLightingPrefs}
              />
            )}
            {tab === 'macros' && (
              <MacroView
                snapshot={snapshot}
                macros={macroDraft}
                dirty={macrosDirty}
                connected={status.connected}
                onChangeMacros={handleChangeMacroDraft}
                onSaveMacros={handleSaveMacros}
              />
            )}
            {tab === 'profiles' && (
              <ProfilesView
                model={activeModel}
                snapshot={snapshot}
                store={store}
                connected={status.connected}
                onRefreshStore={setStore}
                onApplyProfile={handleApplyProfile}
                onRestoreFactory={handleRestoreFactory}
                notify={notify}
              />
            )}
            {tab === 'tester' && (
              <TesterView
                model={activeModel}
                theme={theme}
                snapshot={snapshot}
                connected={status.connected}
              />
            )}
          </div>
        </main>
      </div>

      {/* Material 3 Snackbars */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span
              className="dot"
              style={{
                background:
                  t.tone === 'error'
                    ? '#e2948c'
                    : t.tone === 'success'
                      ? '#a9c7ad'
                      : '#d6cfc2',
              }}
            />
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
