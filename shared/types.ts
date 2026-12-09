export interface PhysicalKey {
  id: string;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  zone: 'alpha' | 'mod' | 'accent' | 'media';
  defaultHint: string;
}

export interface PhysicalEncoder {
  id: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LightingEffectOption {
  id: number;
  rawName: string;
  zhName: string;
  desc: string;
  supportsColor: boolean;
  supportsSpeed: boolean;
}

export interface CustomKeycodeDef {
  index: number;
  code: number; // 0x7F00 + index
  rawName: string;
  shortName: string;
  zhName: string;
  zhShort: string;
  description: string;
}

export interface LightingState {
  brightness: number; // 0..9
  effect: number; // 0..18
  speed: number; // 0..4
  hue: number; // 0..255
  saturation: number; // 0..255
}

export interface EncoderMapping {
  ccw: number;
  cw: number;
}

export type MacroAction =
  | { type: 'text'; text: string }
  | { type: 'tap'; keycode: number }
  | { type: 'down'; keycode: number }
  | { type: 'up'; keycode: number }
  | { type: 'delay'; ms: number };

export interface MacroSlot {
  index: number;
  actions: MacroAction[];
}

export interface KeyboardSnapshot {
  protocolVersion: number;
  layers: number;
  rows: number;
  cols: number;
  /** keymaps[layer][row][col] = 16-bit QMK/VIA v11 keycode */
  keymaps: number[][][];
  /** encoders[layer] = { ccw, cw } for encoder 0 */
  encoders: EncoderMapping[];
  lighting: LightingState;
  macroCount: number;
  macroBufferSize: number;
  macros: MacroSlot[];
}

export interface DeviceStatus {
  connected: boolean;
  productName: string;
  manufacturer: string;
  vid: number;
  pid: number;
  protocolVersion: number;
  error?: string;
}

export interface Profile {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  keymaps: number[][][];
  encoders: EncoderMapping[];
  lighting: LightingState;
  macros: MacroSlot[];
}

export interface AutoSwitchRule {
  id: string;
  enabled: boolean;
  processName: string; // e.g. "Code.exe"
  label: string;
  profileId: string;
  applyKeymap: boolean;
  applyLighting: boolean;
}

export interface AppSettings {
  minimizeToTray: boolean;
  autoSwitchEnabled: boolean;
  activeProfileId: string | null;
  fallbackProfileId: string | null;
}

export interface FactoryBackup {
  capturedAt: string;
  protocolVersion: number;
  keymaps: number[][][];
  encoders: EncoderMapping[];
  lighting: LightingState;
  macros: MacroSlot[];
}

export interface StoreData {
  settings: AppSettings;
  profiles: Profile[];
  rules: AutoSwitchRule[];
  factoryBackup: FactoryBackup | null;
}

export interface RunningWindowInfo {
  processName: string;
  title: string;
}

export interface Mg65Api {
  platform: string;
  getDeviceStatus: () => Promise<DeviceStatus>;
  connectAndRead: () => Promise<{ status: DeviceStatus; snapshot: KeyboardSnapshot | null }>;
  setKeycode: (layer: number, row: number, col: number, keycode: number) => Promise<void>;
  setEncoder: (layer: number, encoderId: number, clockwise: boolean, keycode: number) => Promise<void>;
  setLighting: (lighting: LightingState, save?: boolean) => Promise<void>;
  setMacros: (macros: MacroSlot[]) => Promise<{ bytesUsed: number; bufferSize: number }>;
  readMatrixState: () => Promise<boolean[][]>;
  getStore: () => Promise<StoreData>;
  saveProfile: (profile: Omit<Profile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<StoreData>;
  deleteProfile: (id: string) => Promise<StoreData>;
  applyProfile: (id: string, opts?: { applyKeymap?: boolean; applyLighting?: boolean; applyMacros?: boolean }) => Promise<KeyboardSnapshot>;
  restoreFactoryBackup: () => Promise<KeyboardSnapshot>;
  exportProfileJson: (id: string) => Promise<{ canceled: boolean; filePath?: string }>;
  importProfileJson: () => Promise<{ canceled: boolean; store?: StoreData; error?: string }>;
  saveRules: (rules: AutoSwitchRule[]) => Promise<StoreData>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<StoreData>;
  listRunningWindows: () => Promise<RunningWindowInfo[]>;
  minimizeToTray: () => Promise<void>;
  onDeviceStatusChange: (cb: (status: DeviceStatus) => void) => () => void;
  onSnapshotUpdated: (cb: (snapshot: KeyboardSnapshot) => void) => () => void;
  onAutoSwitchTriggered: (cb: (info: { processName: string; profileName: string; profileId: string }) => void) => () => void;
}
