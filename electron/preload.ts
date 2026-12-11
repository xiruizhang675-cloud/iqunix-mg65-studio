import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  AutoSwitchRule,
  DeviceStatus,
  KeyboardSnapshot,
  LightingState,
  MacroSlot,
  Mg65Api,
  Profile,
} from '../shared/types';

const api: Mg65Api = {
  platform: process.platform,
  getDeviceStatus: () => ipcRenderer.invoke('mg65:get-status'),
  connectAndRead: () => ipcRenderer.invoke('mg65:connect-and-read'),
  setKeycode: (layer, row, col, keycode) =>
    ipcRenderer.invoke('mg65:set-keycode', layer, row, col, keycode),
  setEncoder: (layer, encoderId, clockwise, keycode) =>
    ipcRenderer.invoke('mg65:set-encoder', layer, encoderId, clockwise, keycode),
  setLighting: (lighting: LightingState, save = true) =>
    ipcRenderer.invoke('mg65:set-lighting', lighting, save),
  setMacros: (macros: MacroSlot[]) => ipcRenderer.invoke('mg65:set-macros', macros),
  readMatrixState: () => ipcRenderer.invoke('mg65:read-matrix'),
  getStore: () => ipcRenderer.invoke('store:get'),
  saveProfile: (profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) =>
    ipcRenderer.invoke('store:save-profile', profile),
  deleteProfile: (id: string) => ipcRenderer.invoke('store:delete-profile', id),
  applyProfile: (id, opts) => ipcRenderer.invoke('store:apply-profile', id, opts),
  restoreFactoryBackup: () => ipcRenderer.invoke('store:restore-factory'),
  exportProfileJson: (id: string) => ipcRenderer.invoke('store:export-profile', id),
  importProfileJson: () => ipcRenderer.invoke('store:import-profile'),
  saveRules: (rules: AutoSwitchRule[]) => ipcRenderer.invoke('store:save-rules', rules),
  updateSettings: (patch: Partial<AppSettings>) =>
    ipcRenderer.invoke('store:update-settings', patch),
  listRunningWindows: () => ipcRenderer.invoke('system:list-windows'),
  setWindowTheme: (theme) => ipcRenderer.invoke('window:set-theme', theme),
  setMacroRecordingMode: (enabled) => ipcRenderer.invoke('window:set-macro-recording', enabled),
  minimizeToTray: () => ipcRenderer.invoke('window:minimize-to-tray'),
  onDeviceStatusChange: (cb: (status: DeviceStatus) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, status: DeviceStatus) => cb(status);
    ipcRenderer.on('mg65:status-changed', listener);
    return () => ipcRenderer.removeListener('mg65:status-changed', listener);
  },
  onSnapshotUpdated: (cb: (snapshot: KeyboardSnapshot) => void) => {
    const listener = (_e: Electron.IpcRendererEvent, snap: KeyboardSnapshot) => cb(snap);
    ipcRenderer.on('mg65:snapshot-updated', listener);
    return () => ipcRenderer.removeListener('mg65:snapshot-updated', listener);
  },
  onAutoSwitchTriggered: (
    cb: (info: { processName: string; profileName: string; profileId: string }) => void,
  ) => {
    const listener = (
      _e: Electron.IpcRendererEvent,
      info: { processName: string; profileName: string; profileId: string },
    ) => cb(info);
    ipcRenderer.on('mg65:auto-switched', listener);
    return () => ipcRenderer.removeListener('mg65:auto-switched', listener);
  },
};

contextBridge.exposeInMainWorld('mg65', api);
