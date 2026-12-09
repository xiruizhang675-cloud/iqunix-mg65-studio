import React, { useState } from 'react';
import {
  AppWindow,
  Check,
  Download,
  FolderKanban,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AutoSwitchRule,
  KeyboardSnapshot,
  MgModelSpec,
  RunningWindowInfo,
  StoreData,
} from '../../shared/types';
import { getModelSpec } from '../../shared/models';
import { MORANDI_PROFILE_COLORS } from '../utils/color';

interface ProfilesViewProps {
  model: MgModelSpec;
  snapshot: KeyboardSnapshot | null;
  store: StoreData;
  connected: boolean;
  onRefreshStore: (next: StoreData) => void;
  onApplyProfile: (id: string) => Promise<void>;
  onRestoreFactory: () => Promise<void>;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

export const ProfilesView: React.FC<ProfilesViewProps> = ({
  model,
  snapshot,
  store,
  connected,
  onRefreshStore,
  onApplyProfile,
  onRestoreFactory,
  notify,
}) => {
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newColor, setNewColor] = useState(MORANDI_PROFILE_COLORS[0]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [runningWindows, setRunningWindows] = useState<RunningWindowInfo[]>([]);
  const [ruleProc, setRuleProc] = useState('');
  const [ruleLabel, setRuleLabel] = useState('');
  const [ruleProfileId, setRuleProfileId] = useState<string>(store.profiles[0]?.id ?? '');
  const [ruleApplyKeymap, setRuleApplyKeymap] = useState(true);
  const [ruleApplyLighting, setRuleApplyLighting] = useState(true);

  const handleCreateProfile = async () => {
    if (!snapshot) {
      notify('请先连接 MG65 读取键盘配置后再保存方案', 'error');
      return;
    }
    const name = newName.trim() || `${model.name} 方案 ${store.profiles.length + 1}`;
    const updated = await window.mg65.saveProfile({
      modelId: model.id,
      name,
      description: newDesc.trim() || `从当前 ${model.name} 硬件状态保存`,
      color: newColor,
      keymaps: structuredClone(snapshot.keymaps),
      encoders: structuredClone(snapshot.encoders),
      encodersById: snapshot.encodersById ? structuredClone(snapshot.encodersById) : undefined,
      lighting: structuredClone(snapshot.lighting),
      macros: structuredClone(snapshot.macros),
    });
    onRefreshStore(updated);
    setNewName('');
    setNewDesc('');
    notify(`已保存方案「${name}」`, 'success');
  };

  const handleOverwriteProfile = async (id: string, name: string) => {
    if (!snapshot) return;
    const existing = store.profiles.find((p) => p.id === id);
    if (!existing) return;
    const updated = await window.mg65.saveProfile({
      id,
      name: existing.name,
      description: existing.description,
      color: existing.color,
      keymaps: structuredClone(snapshot.keymaps),
      encoders: structuredClone(snapshot.encoders),
      lighting: structuredClone(snapshot.lighting),
      macros: structuredClone(snapshot.macros),
    });
    onRefreshStore(updated);
    notify(`已用当前键盘状态更新「${name}」`, 'success');
  };

  const handleDeleteProfile = async (id: string, name: string) => {
    const updated = await window.mg65.deleteProfile(id);
    onRefreshStore(updated);
    notify(`已删除方案「${name}」`, 'info');
  };

  const handleExport = async (id: string) => {
    const res = await window.mg65.exportProfileJson(id);
    if (!res.canceled) {
      notify(`已导出配置到 ${res.filePath}`, 'success');
    }
  };

  const handleImport = async () => {
    const res = await window.mg65.importProfileJson();
    if (res.canceled) return;
    if (res.error) {
      notify(res.error, 'error');
    } else if (res.store) {
      onRefreshStore(res.store);
      notify('已成功导入配置方案', 'success');
    }
  };

  const handleLoadRunningApps = async () => {
    const list = await window.mg65.listRunningWindows();
    setRunningWindows(list);
    if (list.length === 0) {
      notify('未获取到带窗口的运行程序', 'info');
    }
  };

  const isMac = window.mg65?.platform === 'darwin';

  const handleAddRule = async () => {
    const proc = ruleProc.trim();
    const targetPid = ruleProfileId || store.profiles[0]?.id;
    if (!proc || !targetPid) {
      notify(
        isMac ? '请填写应用名（如 Visual Studio Code）并选择目标方案' : '请填写进程名（如 Code.exe）并选择目标方案',
        'error',
      );
      return;
    }
    const normalizedProc = isMac
      ? proc
      : proc.toLowerCase().endsWith('.exe')
        ? proc
        : `${proc}.exe`;
    const nextRule: AutoSwitchRule = {
      id: `${Date.now()}`,
      enabled: true,
      processName: normalizedProc,
      label: ruleLabel.trim() || proc,
      profileId: targetPid,
      applyKeymap: ruleApplyKeymap,
      applyLighting: ruleApplyLighting,
    };
    const updated = await window.mg65.saveRules([...store.rules, nextRule]);
    onRefreshStore(updated);
    setRuleProc('');
    setRuleLabel('');
    notify(`已添加应用联动规则：${nextRule.processName}`, 'success');
  };

  const handleToggleRule = async (id: string) => {
    const next = store.rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    onRefreshStore(await window.mg65.saveRules(next));
  };

  const handleDeleteRule = async (id: string) => {
    const next = store.rules.filter((r) => r.id !== id);
    onRefreshStore(await window.mg65.saveRules(next));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Local Profiles Library */}
      <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FolderKanban size={18} color="var(--md-primary)" />
            <span style={{ fontSize: 15.5, fontWeight: 600 }}>本地配置方案库</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={() => void handleImport()}>
              <Upload size={13} /> 导入 JSON
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              disabled={!connected || !store.factoryBackup || busyId !== null}
              onClick={async () => {
                setBusyId('factory');
                try {
                  await onRestoreFactory();
                } finally {
                  setBusyId(null);
                }
              }}
            >
              <RotateCcw size={13} />
              {busyId === 'factory' ? '正在恢复...' : '恢复出厂备份'}
            </button>
          </div>
        </div>

        {/* Create new profile row */}
        <div
          className="m3-subpanel"
          style={{
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
            alignItems: 'center',
          }}
        >
          <input
            className="input-field"
            style={{ width: 180, height: 34 }}
            placeholder="新方案名称（如 编程 / 办公）"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <input
            className="input-field"
            style={{ flex: 1, minWidth: 200, height: 34 }}
            placeholder="备注说明（可选）"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 6, padding: '0 4px' }}>
            {MORANDI_PROFILE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewColor(c)}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: c,
                  border: newColor === c ? '2px solid var(--md-on-surface)' : '2px solid transparent',
                  cursor: 'pointer',
                }}
              />
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!snapshot}
            onClick={() => void handleCreateProfile()}
          >
            <Plus size={14} /> 保存当前键盘为方案
          </button>
        </div>

        {/* Profiles Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
            gap: 12,
          }}
        >
          {store.profiles.map((p) => {
            const isActive = store.settings.activeProfileId === p.id;
            return (
              <div
                key={p.id}
                className="m3-outlined"
                style={{
                  borderColor: isActive ? 'var(--md-primary)' : 'var(--md-outline-variant)',
                  background: isActive
                    ? 'var(--md-surface-container-lowest)'
                    : 'var(--md-surface-container-lowest)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: p.color,
                      }}
                    />
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</span>
                  </div>
                  {isActive && (
                    <span className="chip chip-online" style={{ height: 22, fontSize: 11 }}>
                      <Check size={11} /> 当前激活
                    </span>
                  )}
                </div>

                <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)', minHeight: 18 }}>
                  {p.description}
                </div>

                <div style={{ fontSize: 11.5, color: 'var(--md-on-surface-muted)', fontFamily: 'var(--font-mono)' }}>
                  {p.modelId ? `${getModelSpec(p.modelId).name} · ` : ''}
                  {p.keymaps.length} 层键位 · 灯效 #{p.lighting.effect} (亮度 {p.lighting.brightness})
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                  <button
                    type="button"
                    className="btn btn-tonal btn-sm"
                    style={{ flex: 1 }}
                    disabled={!connected || busyId !== null}
                    onClick={async () => {
                      setBusyId(p.id);
                      try {
                        await onApplyProfile(p.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    {busyId === p.id ? '写入中...' : '应用到键盘'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={!snapshot}
                    onClick={() => void handleOverwriteProfile(p.id, p.name)}
                  >
                    覆写
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    title="导出为 JSON"
                    onClick={() => void handleExport(p.id)}
                  >
                    <Download size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    title="删除方案"
                    onClick={() => void handleDeleteProfile(p.id, p.name)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {store.factoryBackup && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--md-on-surface-muted)' }}>
            <ShieldCheck size={15} color="var(--md-primary)" />
            已自动保护首次出厂备份（{new Date(store.factoryBackup.capturedAt).toLocaleString()}），可随时一键还原
          </div>
        )}
      </div>

      {/* Foreground App Auto-Switch */}
      <div className="m3-panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AppWindow size={18} color="var(--md-primary)" />
              <span style={{ fontSize: 15.5, fontWeight: 600 }}>前台应用自动切换</span>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-variant)', marginTop: 3 }}>
              {isMac
                ? '监测 macOS 当前前台应用，切换到指定软件时自动应用对应灯效与键位方案'
                : '监测 Windows 当前活动窗口，切换到指定软件或游戏时自动应用对应灯效与键位方案'}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer', color: 'var(--md-on-surface-variant)' }}>
              <input
                type="checkbox"
                checked={store.settings.minimizeToTray}
                onChange={async (e) => {
                  const next = await window.mg65.updateSettings({ minimizeToTray: e.target.checked });
                  onRefreshStore(next);
                }}
              />
              {isMac ? '关闭窗口时收起到菜单栏' : '关闭窗口时收起到托盘'}
            </label>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12.5,
                fontWeight: 600,
                color: store.settings.autoSwitchEnabled ? 'var(--md-primary)' : 'var(--md-on-surface-variant)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={store.settings.autoSwitchEnabled}
                onChange={async (e) => {
                  const next = await window.mg65.updateSettings({
                    autoSwitchEnabled: e.target.checked,
                  });
                  onRefreshStore(next);
                  notify(
                    e.target.checked ? '已开启前台应用自动切换' : '已关闭前台应用自动切换',
                    'info',
                  );
                }}
              />
              启用自动切换
            </label>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12.5 }}>
          <span style={{ color: 'var(--md-on-surface-variant)' }}>离开规则应用后自动恢复默认方案：</span>
          <select
            className="input-field"
            style={{ width: 220, height: 32 }}
            value={store.settings.fallbackProfileId ?? ''}
            onChange={async (e) => {
              const next = await window.mg65.updateSettings({
                fallbackProfileId: e.target.value || null,
              });
              onRefreshStore(next);
            }}
          >
            <option value="">保持不变（不回退）</option>
            {store.profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Add Rule Form */}
        <div className="m3-subpanel" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className="input-field"
              style={{ width: 170, height: 32, fontFamily: 'var(--font-mono)' }}
              placeholder={isMac ? '应用名如 Safari' : '进程名如 Code.exe'}
              value={ruleProc}
              onChange={(e) => setRuleProc(e.target.value)}
            />
            <input
              className="input-field"
              style={{ width: 130, height: 32 }}
              placeholder="备注名（可选）"
              value={ruleLabel}
              onChange={(e) => setRuleLabel(e.target.value)}
            />
            <select
              className="input-field"
              style={{ width: 170, height: 32 }}
              value={ruleProfileId || store.profiles[0]?.id || ''}
              onChange={(e) => setRuleProfileId(e.target.value)}
            >
              {store.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  切换至: {p.name}
                </option>
              ))}
            </select>

            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
              <input
                type="checkbox"
                checked={ruleApplyLighting}
                onChange={(e) => setRuleApplyLighting(e.target.checked)}
              />
              灯效
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5 }}>
              <input
                type="checkbox"
                checked={ruleApplyKeymap}
                onChange={(e) => setRuleApplyKeymap(e.target.checked)}
              />
              键位
            </label>

            <button type="button" className="btn btn-sm" onClick={() => void handleLoadRunningApps()}>
              <RefreshCw size={12} /> 扫描当前窗口
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleAddRule()}>
              <Plus size={13} /> 添加规则
            </button>
          </div>

          {runningWindows.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 4 }}>
              {runningWindows.map((w) => (
                <button
                  key={w.processName}
                  type="button"
                  className="btn btn-sm"
                  style={{ height: 26, fontSize: 11.5 }}
                  title={w.title}
                  onClick={() => {
                    setRuleProc(w.processName);
                    setRuleLabel(w.title.slice(0, 18));
                  }}
                >
                  {w.processName}
                </button>
              ))}
            </div>
          )}
        </div>

        {store.rules.length === 0 ? (
          <div style={{ fontSize: 12.5, color: 'var(--md-on-surface-muted)' }}>
            尚未添加应用联动规则。点击「扫描当前窗口」可快速选择正在运行的软件或游戏。
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {store.rules.map((r) => {
              const target = store.profiles.find((p) => p.id === r.profileId);
              return (
                <div
                  key={r.id}
                  className="m3-outlined"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    gap: 10,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={() => void handleToggleRule(r.id)}
                    />
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600 }}>
                      {r.processName}
                    </span>
                    <span style={{ fontSize: 12, color: 'var(--md-on-surface-muted)' }}>({r.label})</span>
                    <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)' }}>→</span>
                    <span className="chip">
                      <span className="dot" style={{ background: target?.color ?? 'var(--md-primary)' }} />
                      {target?.name ?? '已删除方案'}
                    </span>
                    <span style={{ fontSize: 11.5, color: 'var(--md-on-surface-muted)' }}>
                      {[r.applyLighting ? '灯效' : '', r.applyKeymap ? '键位' : '']
                        .filter(Boolean)
                        .join(' + ')}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => void handleDeleteRule(r.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
