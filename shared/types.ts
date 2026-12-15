export type MgModelId =
  | 'mg65'
  | 'mg65-pro'
  | 'mg75'
  | 'mg75-pro'
  | 'mg96'
  | 'mg96-pro';

export type MgSeries = 'MG65' | 'MG75' | 'MG96';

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

export interface XClusterArmDef {
  id: string;
  row: number;
  col: number;
  quadrant: 'tl' | 'tr' | 'bl' | 'br';
  glyph: string;
  defaultHint: string;
}

export interface KeycapVisualSpec {
  kind:
    | 'alpha'
    | 'num-mac'
    | 'f-mac'
    | 'dual'
    | 'mod-line'
    | 'mod-bracket'
    | 'hatch-mod'
    | 'enter'
    | 'shift'
    | 'arrow'
    | 'space'
    | 'copper-x'
    | 'cream-x'
    | 'numpad-sub';
  top?: string;
  bot?: string;
  sub?: string;
  label?: string;
  dashed?: boolean;
  homing?: boolean;
  arrowRot?: number;
  side?: 'left' | 'right';
}

export interface MgModelSpec {
  id: MgModelId;
  series: MgSeries;
  name: string;
  subtitle: string;
  hasProSidebar: boolean;
  mainCols: number;
  mainRows: number;
  unitSize: number;
  encoderId: number;
  rollerEngraving: string;
  mainKeys: PhysicalKey[];
  xClusterArms: XClusterArmDef[];
  allKeys: PhysicalKey[];
  customKeycodes: CustomKeycodeDef[];
  factoryL0Codes: Record<string, number>;
  keycapVisuals: Record<string, KeycapVisualSpec>;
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
  /** encoders[layer] = { ccw, cw } for primary encoder (kept for backward compatibility) */
  encoders: EncoderMapping[];
  /** encodersById[encoderId][layer] = { ccw, cw } (e0 for MG65/MG75, e1 for MG96) */
  encodersById?: Record<number, EncoderMapping[]>;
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
  detectedSeries?: MgSeries | null;
  error?: string;
}

export interface Profile {
  id: string;
  modelId?: MgModelId;
  name: string;
  description: string;
  color: string;
  createdAt: string;
  updatedAt: string;
  keymaps: number[][][];
  encoders: EncoderMapping[];
  encodersById?: Record<number, EncoderMapping[]>;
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

export type ThemeMode = 'light' | 'dark';

export type LightingSceneId = 'showcase' | 'quiet' | 'custom';

export interface AppSettings {
  selectedModelId: MgModelId;
  theme: ThemeMode;
  minimizeToTray: boolean;
  autoSwitchEnabled: boolean;
  activeProfileId: string | null;
  fallbackProfileId: string | null;
  lightingScene?: LightingSceneId;
  showcaseLighting?: { brightness: number; speed: number };
  customLighting?: LightingState;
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
  setWindowTheme: (theme: ThemeMode) => Promise<void>;
  setMacroRecordingMode: (enabled: boolean) => Promise<void>;
  minimizeToTray: () => Promise<void>;
  onDeviceStatusChange: (cb: (status: DeviceStatus) => void) => () => void;
  onSnapshotUpdated: (cb: (snapshot: KeyboardSnapshot) => void) => () => void;
  onAutoSwitchTriggered: (cb: (info: { processName: string; profileName: string; profileId: string }) => void) => () => void;
}
