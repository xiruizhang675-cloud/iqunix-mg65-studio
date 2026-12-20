import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  powerMonitor,
  Tray,
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { Mg65ViaClient } from './via-hid';
import { LocalStore } from './store';
import { ForegroundWindowWatcher } from './window-watcher';
import { getModelSpec } from '../shared/models';
import type {
  AppSettings,
  AutoSwitchRule,
  KeyboardSnapshot,
  LightingState,
  MacroSlot,
  Profile,
  ThemeMode,
} from '../shared/types';

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;
let isMacroRecording = false;
let savedNonMacMenu: Menu | null = null;

const via = new Mg65ViaClient();
let store: LocalStore;
let watcher: ForegroundWindowWatcher;
let hotplugTimer: NodeJS.Timeout | null = null;
let lastAutoAppliedProfileId: string | null = null;

function loadAppIcon(): Electron.NativeImage {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'build', 'icon.ico'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    }
  }
  return nativeImage.createEmpty();
}

function sendToRenderer(channel: string, payload: unknown): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const data = store.getData();
  const status = via.getStatus();

  const profileItems: Electron.MenuItemConstructorOptions[] =
    data.profiles.length > 0
      ? data.profiles.map((p) => ({
          label: p.name,
          type: 'radio',
          checked: data.settings.activeProfileId === p.id,
          enabled: status.connected,
          click: async () => {
            try {
              const snap = await applyProfileInternal(p.id, {
                applyKeymap: true,
                applyLighting: true,
                applyMacros: true,
              });
              sendToRenderer('mg65:snapshot-updated', snap);
            } catch {
              // ignore tray error
            }
          },
        }))
      : [{ label: '暂无已保存方案', enabled: false }];

  const menu = Menu.buildFromTemplate([
    {
      label: status.connected
        ? `● ${status.detectedSeries ?? 'MG'} 已连接 (VIA v${status.protocolVersion})`
        : '○ 键盘未连接 (请使用 USB 有线)',
      enabled: false,
    },
    { type: 'separator' },
    { label: '快速切换配置方案', submenu: profileItems },
    {
      label: '前台应用自动切换',
      type: 'checkbox',
      checked: data.settings.autoSwitchEnabled,
      click: () => {
        const next = !store.getData().settings.autoSwitchEnabled;
        store.updateSettings({ autoSwitchEnabled: next });
        syncWatcherState();
        rebuildTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: '打开 Magi Studio',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    {
      label: '退出程序',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(menu);
  tray.setToolTip(
    status.connected ? 'Magi Studio (已连接)' : 'Magi Studio (等待连接)',
  );
}

async function applyProfileInternal(
  id: string,
  opts?: { applyKeymap?: boolean; applyLighting?: boolean; applyMacros?: boolean },
): Promise<KeyboardSnapshot> {
  const profile = store.getProfile(id);
  if (!profile) {
    throw new Error('找不到目标配置方案');
  }
  const applyKeymap = opts?.applyKeymap ?? true;
  const applyLighting = opts?.applyLighting ?? true;
  const applyMacros = opts?.applyMacros ?? true;
  const activeModel = getModelSpec(store.getData().settings.selectedModelId);
  const encList =
    profile.encodersById?.[activeModel.encoderId] ?? profile.encoders;

  await via.applyFullState({
    keymaps: applyKeymap ? profile.keymaps : undefined,
    encoders: applyKeymap ? encList : undefined,
    encoderId: activeModel.encoderId,
    lighting: applyLighting ? profile.lighting : undefined,
    macros: applyMacros ? profile.macros : undefined,
  });

  store.updateSettings({ activeProfileId: profile.id });
  rebuildTrayMenu();
  return via.connectAndRead();
}

function syncWatcherState(): void {
  const { autoSwitchEnabled } = store.getData().settings;
  if (autoSwitchEnabled) {
    watcher.start();
  } else {
    watcher.stop();
    lastAutoAppliedProfileId = null;
  }
}

async function handleForegroundProcessChange(processName: string): Promise<void> {
  const data = store.getData();
  if (!data.settings.autoSwitchEnabled || !via.isConnected()) return;

  const lower = processName.toLowerCase();
  const matchedRule = data.rules.find(
    (r) => r.enabled && r.processName.toLowerCase() === lower,
  );

  let targetProfileId: string | null = null;
  let applyKeymap = true;
  let applyLighting = true;

  if (matchedRule) {
    targetProfileId = matchedRule.profileId;
    applyKeymap = matchedRule.applyKeymap;
    applyLighting = matchedRule.applyLighting;
  } else if (data.settings.fallbackProfileId) {
    targetProfileId = data.settings.fallbackProfileId;
  }

  if (!targetProfileId || targetProfileId === lastAutoAppliedProfileId) return;

  const profile = store.getProfile(targetProfileId);
  if (!profile) return;

  try {
    lastAutoAppliedProfileId = targetProfileId;
    const snap = await applyProfileInternal(targetProfileId, {
      applyKeymap,
      applyLighting,
      applyMacros: false,
    });
    sendToRenderer('mg65:snapshot-updated', snap);
    sendToRenderer('mg65:auto-switched', {
      processName,
      profileName: profile.name,
      profileId: profile.id,
    });
  } catch {
    lastAutoAppliedProfileId = null;
  }
}

function startHotplugPolling(): void {
  if (hotplugTimer) return;
  hotplugTimer = setInterval(async () => {
    const present = via.checkPresence();
    if (present && !via.isConnected()) {
      try {
        const snap = await via.connectAndRead();
        store.ensureFactoryBackup(snap, via.getStatus().detectedSeries);
        sendToRenderer('mg65:status-changed', via.getStatus());
        sendToRenderer('mg65:snapshot-updated', snap);
        rebuildTrayMenu();
      } catch {
        // retry on next tick
      }
    } else if (!present && via.isConnected()) {
      via.disconnect();
      sendToRenderer('mg65:status-changed', via.getStatus());
      rebuildTrayMenu();
    }
  }, 2200);
}

function applyWindowTheme(theme: ThemeMode): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const isDark = theme === 'dark';
  const bg = isDark ? '#1E1D1B' : '#F8F5F0';
  const sym = isDark ? '#E6E0D7' : '#3D3933';
  mainWindow.setBackgroundColor(bg);
  if (process.platform !== 'darwin' && typeof mainWindow.setTitleBarOverlay === 'function') {
    mainWindow.setTitleBarOverlay({
      color: bg,
      symbolColor: sym,
      height: 52,
    });
  }
}

function createWindow(): void {
  const isMac = process.platform === 'darwin';
  const initialTheme = store.getData().settings.theme ?? 'light';
  const isDark = initialTheme === 'dark';
  const bg = isDark ? '#1E1D1B' : '#F8F5F0';
  const sym = isDark ? '#E6E0D7' : '#3D3933';

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: bg,
    icon: loadAppIcon(),
    title: 'Magi Studio',
    ...(isMac
      ? {
          titleBarStyle: 'hiddenInset' as const,
          trafficLightPosition: { x: 16, y: 18 },
        }
      : {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: {
            color: bg,
            symbolColor: sym,
            height: 52,
          },
        }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    const devUrl = 'http://localhost:5173';
    const prodHtml = path.join(__dirname, '..', 'dist', 'index.html');
    if (!app.isPackaged && !fs.existsSync(prodHtml)) {
      mainWindow.loadURL(devUrl);
    } else {
      mainWindow.loadFile(prodHtml);
    }
  }

  mainWindow.on('close', (event) => {
    if (!isQuitting && store.getData().settings.minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('blur', () => {
    if (isMacroRecording) {
      setMacroRecordingMenu(false);
    }
  });

  mainWindow.on('closed', () => {
    if (isMacroRecording) {
      setMacroRecordingMenu(false);
    }
    mainWindow = null;
  });
}

function setupMacAppMenu(): void {
  if (process.platform !== 'darwin') return;
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: app.name,
      submenu: [
        { role: 'about', label: '关于 Magi Studio' },
        { type: 'separator' },
        { role: 'hide', label: '隐藏窗口' },
        { role: 'hideOthers', label: '隐藏其他' },
        { role: 'unhide', label: '全部显示' },
        { type: 'separator' },
        {
          label: '退出 Magi Studio',
          accelerator: 'Command+Q',
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' },
        { role: 'redo', label: '重做' },
        { type: 'separator' },
        { role: 'cut', label: '剪切' },
        { role: 'copy', label: '复制' },
        { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' },
      ],
    },
    {
      label: '窗口',
      submenu: [
        { role: 'minimize', label: '最小化' },
        { role: 'zoom', label: '缩放' },
        { role: 'close', label: '关闭窗口' },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function setMacroRecordingMenu(enabled: boolean): void {
  if (isMacroRecording === enabled) return;
  isMacroRecording = enabled;

  if (process.platform === 'darwin') {
    if (enabled) {
      // Remove all native Cmd+C/V/X/A/Z/W/H/M/Q accelerators while recording
      // so macOS delivers every key combination directly to the renderer.
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([{ label: app.name, submenu: [] }]),
      );
    } else {
      setupMacAppMenu();
    }
  } else {
    if (enabled) {
      savedNonMacMenu = Menu.getApplicationMenu();
      Menu.setApplicationMenu(null);
    } else {
      Menu.setApplicationMenu(savedNonMacMenu);
      savedNonMacMenu = null;
    }
  }
}

function registerIpc(): void {
  ipcMain.handle('mg65:get-status', () => via.getStatus());

  ipcMain.handle('mg65:connect-and-read', async () => {
    try {
      const snapshot = await via.connectAndRead();
      store.ensureFactoryBackup(snapshot, via.getStatus().detectedSeries);
      rebuildTrayMenu();
      return { status: via.getStatus(), snapshot };
    } catch (err) {
      const status = via.getStatus();
      status.error = err instanceof Error ? err.message : String(err);
      rebuildTrayMenu();
      return { status, snapshot: null };
    }
  });

  ipcMain.handle('mg65:set-keycode', async (_e, layer: number, row: number, col: number, kc: number) => {
    await via.setKeycode(layer, row, col, kc);
  });

  ipcMain.handle(
    'mg65:set-encoder',
    async (_e, layer: number, encoderId: number, clockwise: boolean, kc: number) => {
      await via.setEncoder(layer, encoderId, clockwise, kc);
    },
  );

  ipcMain.handle('mg65:set-lighting', async (_e, lighting: LightingState, save = true) => {
    try {
      await via.setLighting(lighting, save);
    } catch (err) {
      if (!via.isConnected()) {
        sendToRenderer('mg65:status-changed', via.getStatus());
        rebuildTrayMenu();
      }
      throw err;
    }
  });

  ipcMain.handle('mg65:set-macros', async (_e, macros: MacroSlot[]) => {
    return via.setMacros(macros);
  });

  ipcMain.handle('mg65:read-matrix', async () => {
    return via.readMatrixState();
  });

  ipcMain.handle('store:get', () => store.getData());

  ipcMain.handle(
    'store:save-profile',
    (_e, profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const updated = store.saveProfile(profile);
      rebuildTrayMenu();
      return updated;
    },
  );

  ipcMain.handle('store:delete-profile', (_e, id: string) => {
    const updated = store.deleteProfile(id);
    rebuildTrayMenu();
    return updated;
  });

  ipcMain.handle(
    'store:apply-profile',
    async (
      _e,
      id: string,
      opts?: { applyKeymap?: boolean; applyLighting?: boolean; applyMacros?: boolean },
    ) => {
      return applyProfileInternal(id, opts);
    },
  );

  ipcMain.handle('store:restore-factory', async () => {
    const backup = store.getData().factoryBackup;
    if (!backup) {
      throw new Error('尚无出厂备份数据');
    }
    const activeModel = getModelSpec(store.getData().settings.selectedModelId);
    await via.applyFullState({
      keymaps: backup.keymaps,
      encoders: backup.encoders,
      encoderId: activeModel.encoderId,
      lighting: backup.lighting,
      macros: backup.macros,
    });
    return via.connectAndRead();
  });

  ipcMain.handle('store:export-profile', async (_e, id: string) => {
    const profile = store.getProfile(id);
    if (!profile) return { canceled: true };
    const res = await dialog.showSaveDialog({
      title: '导出 MG65 配置方案',
      defaultPath: `${profile.name}.mg65.json`,
      filters: [{ name: 'MG65 Profile JSON', extensions: ['json'] }],
    });
    if (res.canceled || !res.filePath) return { canceled: true };
    fs.writeFileSync(res.filePath, JSON.stringify(profile, null, 2), 'utf-8');
    return { canceled: false, filePath: res.filePath };
  });

  ipcMain.handle('store:import-profile', async () => {
    const res = await dialog.showOpenDialog({
      title: '导入 MG65 配置方案',
      properties: ['openFile'],
      filters: [{ name: 'MG65 Profile JSON', extensions: ['json'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return { canceled: true };
    try {
      const raw = fs.readFileSync(res.filePaths[0], 'utf-8');
      const parsed = JSON.parse(raw) as Partial<Profile>;
      if (!Array.isArray(parsed.keymaps) || !parsed.lighting) {
        return { canceled: false, error: '无效的 MG65 配置文件格式' };
      }
      const updated = store.saveProfile({
        name: parsed.name || path.basename(res.filePaths[0], '.json'),
        description: parsed.description || '从外部文件导入的配置方案',
        color: parsed.color || '#38BDF8',
        keymaps: parsed.keymaps,
        encoders: Array.isArray(parsed.encoders) ? parsed.encoders : [],
        lighting: parsed.lighting,
        macros: Array.isArray(parsed.macros) ? parsed.macros : [],
      });
      rebuildTrayMenu();
      return { canceled: false, store: updated };
    } catch (err) {
      return {
        canceled: false,
        error: err instanceof Error ? err.message : '读取配置失败',
      };
    }
  });

  ipcMain.handle('store:save-rules', (_e, rules: AutoSwitchRule[]) => {
    const updated = store.saveRules(rules);
    return updated;
  });

  ipcMain.handle('store:update-settings', (_e, patch: Partial<AppSettings>) => {
    const updated = store.updateSettings(patch);
    if (patch.theme) {
      applyWindowTheme(patch.theme);
    }
    syncWatcherState();
    rebuildTrayMenu();
    return updated;
  });

  ipcMain.handle('system:list-windows', () => ForegroundWindowWatcher.listRunningWindows());

  ipcMain.handle('window:set-theme', (_e, theme: ThemeMode) => {
    applyWindowTheme(theme);
  });

  ipcMain.handle('window:set-macro-recording', (_e, enabled: boolean) => {
    setMacroRecordingMenu(Boolean(enabled));
  });

  ipcMain.handle('window:minimize-to-tray', () => {
    mainWindow?.hide();
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    store = new LocalStore(app.getPath('userData'));
    watcher = new ForegroundWindowWatcher((procName) => {
      void handleForegroundProcessChange(procName);
    });

    setupMacAppMenu();
    registerIpc();
    createWindow();

    const appIcon = loadAppIcon();
    const traySize = process.platform === 'darwin' ? 18 : 16;
    tray = new Tray(
      appIcon.isEmpty() ? appIcon : appIcon.resize({ width: traySize, height: traySize }),
    );
    tray.on('double-click', () => {
      if (!mainWindow) createWindow();
      mainWindow?.show();
      mainWindow?.focus();
    });
    rebuildTrayMenu();

    syncWatcherState();
    startHotplugPolling();

    // After OS sleep/hibernation resume, USB HID handles can become zombie handles
    // on Windows & macOS. Proactively drop the stale handle so hotplug polling
    // immediately opens a clean endpoint and refreshes the keyboard snapshot.
    powerMonitor.on('resume', () => {
      if (via.isConnected()) {
        via.disconnect();
        sendToRenderer('mg65:status-changed', via.getStatus());
        rebuildTrayMenu();
      }
    });
  });

  app.on('activate', () => {
    if (!mainWindow) {
      createWindow();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.on('window-all-closed', () => {
    if (!store?.getData().settings.minimizeToTray) {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (hotplugTimer) clearInterval(hotplugTimer);
    watcher?.stop();
    via.disconnect();
  });
}
