import { MG65_CUSTOM_KEYCODES } from './mg65-layout';
import type { CustomKeycodeDef } from './types';

export type KeyCategory =
  | 'basic'
  | 'iqunix'
  | 'media'
  | 'layer'
  | 'lighting'
  | 'macro'
  | 'special';

export interface KeycodeInfo {
  code: number;
  qmk: string;
  label: string;
  subLabel?: string;
  title: string;
  category: KeyCategory;
}

const BASIC_ENTRIES: Array<[number, string, string, string, string?]> = [
  [0x0000, 'KC_NO', '空', '无功能 (KC_NO)'],
  [0x0001, 'KC_TRNS', '▽', '透明继承下层 (KC_TRNS)'],
  [0x0004, 'KC_A', 'A', '字母 A'],
  [0x0005, 'KC_B', 'B', '字母 B'],
  [0x0006, 'KC_C', 'C', '字母 C'],
  [0x0007, 'KC_D', 'D', '字母 D'],
  [0x0008, 'KC_E', 'E', '字母 E'],
  [0x0009, 'KC_F', 'F', '字母 F'],
  [0x000a, 'KC_G', 'G', '字母 G'],
  [0x000b, 'KC_H', 'H', '字母 H'],
  [0x000c, 'KC_I', 'I', '字母 I'],
  [0x000d, 'KC_J', 'J', '字母 J'],
  [0x000e, 'KC_K', 'K', '字母 K'],
  [0x000f, 'KC_L', 'L', '字母 L'],
  [0x0010, 'KC_M', 'M', '字母 M'],
  [0x0011, 'KC_N', 'N', '字母 N'],
  [0x0012, 'KC_O', 'O', '字母 O'],
  [0x0013, 'KC_P', 'P', '字母 P'],
  [0x0014, 'KC_Q', 'Q', '字母 Q'],
  [0x0015, 'KC_R', 'R', '字母 R'],
  [0x0016, 'KC_S', 'S', '字母 S'],
  [0x0017, 'KC_T', 'T', '字母 T'],
  [0x0018, 'KC_U', 'U', '字母 U'],
  [0x0019, 'KC_V', 'V', '字母 V'],
  [0x001a, 'KC_W', 'W', '字母 W'],
  [0x001b, 'KC_X', 'X', '字母 X'],
  [0x001c, 'KC_Y', 'Y', '字母 Y'],
  [0x001d, 'KC_Z', 'Z', '字母 Z'],
  [0x001e, 'KC_1', '1', '数字 1 / !', '!'],
  [0x001f, 'KC_2', '2', '数字 2 / @', '@'],
  [0x0020, 'KC_3', '3', '数字 3 / #', '#'],
  [0x0021, 'KC_4', '4', '数字 4 / $', '$'],
  [0x0022, 'KC_5', '5', '数字 5 / %', '%'],
  [0x0023, 'KC_6', '6', '数字 6 / ^', '^'],
  [0x0024, 'KC_7', '7', '数字 7 / &', '&'],
  [0x0025, 'KC_8', '8', '数字 8 / *', '*'],
  [0x0026, 'KC_9', '9', '数字 9 / (', '('],
  [0x0027, 'KC_0', '0', '数字 0 / )', ')'],
  [0x0028, 'KC_ENT', 'Enter', '回车键'],
  [0x0029, 'KC_ESC', 'Esc', '退出键 Esc'],
  [0x002a, 'KC_BSPC', 'Bksp', '退格键 Backspace'],
  [0x002b, 'KC_TAB', 'Tab', '制表键 Tab'],
  [0x002c, 'KC_SPC', 'Space', '空格键'],
  [0x002d, 'KC_MINS', '-', '减号 - / _', '_'],
  [0x002e, 'KC_EQL', '=', '等号 = / +', '+'],
  [0x002f, 'KC_LBRC', '[', '左方括号 [ / {', '{'],
  [0x0030, 'KC_RBRC', ']', '右方括号 ] / }', '}'],
  [0x0031, 'KC_BSLS', '\\', '反斜杠 \\ / |', '|'],
  [0x0033, 'KC_SCLN', ';', '分号 ; / :', ':'],
  [0x0034, 'KC_QUOT', "'", '引号 \' / "', '"'],
  [0x0035, 'KC_GRV', '`', '波浪号 ` / ~', '~'],
  [0x0036, 'KC_COMM', ',', '逗号 , / <', '<'],
  [0x0037, 'KC_DOT', '.', '句号 . / >', '>'],
  [0x0038, 'KC_SLSH', '/', '斜杠 / / ?', '?'],
  [0x0039, 'KC_CAPS', 'Caps', '大写锁定 Caps Lock'],
  [0x003a, 'KC_F1', 'F1', '功能键 F1'],
  [0x003b, 'KC_F2', 'F2', '功能键 F2'],
  [0x003c, 'KC_F3', 'F3', '功能键 F3'],
  [0x003d, 'KC_F4', 'F4', '功能键 F4'],
  [0x003e, 'KC_F5', 'F5', '功能键 F5'],
  [0x003f, 'KC_F6', 'F6', '功能键 F6'],
  [0x0040, 'KC_F7', 'F7', '功能键 F7'],
  [0x0041, 'KC_F8', 'F8', '功能键 F8'],
  [0x0042, 'KC_F9', 'F9', '功能键 F9'],
  [0x0043, 'KC_F10', 'F10', '功能键 F10'],
  [0x0044, 'KC_F11', 'F11', '功能键 F11'],
  [0x0045, 'KC_F12', 'F12', '功能键 F12'],
  [0x0046, 'KC_PSCR', 'PrtSc', '截屏 Print Screen'],
  [0x0047, 'KC_SCRL', 'ScrLk', '滚动锁定 Scroll Lock'],
  [0x0048, 'KC_PAUS', 'Pause', '暂停 Pause'],
  [0x0049, 'KC_INS', 'Ins', '插入 Insert'],
  [0x004a, 'KC_HOME', 'Home', '行首 Home'],
  [0x004b, 'KC_PGUP', 'PgUp', '上一页 Page Up'],
  [0x004c, 'KC_DEL', 'Del', '删除 Delete'],
  [0x004d, 'KC_END', 'End', '行尾 End'],
  [0x004e, 'KC_PGDN', 'PgDn', '下一页 Page Down'],
  [0x004f, 'KC_RGHT', '→', '方向键右'],
  [0x0050, 'KC_LEFT', '←', '方向键左'],
  [0x0051, 'KC_DOWN', '↓', '方向键下'],
  [0x0052, 'KC_UP', '↑', '方向键上'],
  [0x0053, 'KC_NUM', 'NumLk', '小键盘锁 Num Lock'],
  [0x0054, 'KC_PSLS', 'Num/', '小键盘 /'],
  [0x0055, 'KC_PAST', 'Num*', '小键盘 *'],
  [0x0056, 'KC_PMNS', 'Num-', '小键盘 -'],
  [0x0057, 'KC_PPLS', 'Num+', '小键盘 +'],
  [0x0058, 'KC_PENT', 'Num↵', '小键盘 Enter'],
  [0x0059, 'KC_P1', 'Num1', '小键盘 1'],
  [0x005a, 'KC_P2', 'Num2', '小键盘 2'],
  [0x005b, 'KC_P3', 'Num3', '小键盘 3'],
  [0x005c, 'KC_P4', 'Num4', '小键盘 4'],
  [0x005d, 'KC_P5', 'Num5', '小键盘 5'],
  [0x005e, 'KC_P6', 'Num6', '小键盘 6'],
  [0x005f, 'KC_P7', 'Num7', '小键盘 7'],
  [0x0060, 'KC_P8', 'Num8', '小键盘 8'],
  [0x0061, 'KC_P9', 'Num9', '小键盘 9'],
  [0x0062, 'KC_P0', 'Num0', '小键盘 0'],
  [0x0063, 'KC_PDOT', 'Num.', '小键盘 .'],
  [0x0064, 'KC_NUBS', '\\', 'ISO 反斜杠 / § (KC_NUBS)'],
  [0x0065, 'KC_APP', 'Menu', '右键菜单键 Menu'],
  [0x0067, 'KC_PEQL', 'Num=', '小键盘 = (Apple)'],
  [0x0068, 'KC_F13', 'F13', '扩展功能键 F13'],
  [0x0069, 'KC_F14', 'F14', '扩展功能键 F14'],
  [0x006a, 'KC_F15', 'F15', '扩展功能键 F15'],
  [0x006b, 'KC_F16', 'F16', '扩展功能键 F16'],
  [0x006c, 'KC_F17', 'F17', '扩展功能键 F17'],
  [0x006d, 'KC_F18', 'F18', '扩展功能键 F18'],
  [0x006e, 'KC_F19', 'F19', '扩展功能键 F19'],
  [0x006f, 'KC_F20', 'F20', '扩展功能键 F20'],
  [0x00e0, 'KC_LCTL', 'LCtrl', '左 Ctrl'],
  [0x00e1, 'KC_LSFT', 'LShift', '左 Shift'],
  [0x00e2, 'KC_LALT', 'LAlt', '左 Alt / Option'],
  [0x00e3, 'KC_LGUI', 'LWin', '左 Win / Command'],
  [0x00e4, 'KC_RCTL', 'RCtrl', '右 Ctrl'],
  [0x00e5, 'KC_RSFT', 'RShift', '右 Shift'],
  [0x00e6, 'KC_RALT', 'RAlt', '右 Alt / Option'],
  [0x00e7, 'KC_RGUI', 'RWin', '右 Win / Command'],
];

const MEDIA_ENTRIES: Array<[number, string, string, string]> = [
  [0x00a5, 'KC_PWR', '电源', '系统电源'],
  [0x00a6, 'KC_SLEP', '睡眠', '系统休眠'],
  [0x00a7, 'KC_WAKE', '唤醒', '唤醒系统'],
  [0x00a8, 'KC_MUTE', '静音', '系统静音/取消静音'],
  [0x00a9, 'KC_VOLU', '音量+', '增大音量'],
  [0x00aa, 'KC_VOLD', '音量-', '减小音量'],
  [0x00ab, 'KC_MNXT', '下一曲', '切换下一首媒体'],
  [0x00ac, 'KC_MPRV', '上一曲', '切换上一首媒体'],
  [0x00ad, 'KC_MSTP', '停止', '停止播放'],
  [0x00ae, 'KC_MPLY', '播放', '播放 / 暂停'],
  [0x00af, 'KC_MSEL', '播放器', '打开默认媒体播放器'],
  [0x00b1, 'KC_MAIL', '邮件', '打开默认邮件客户端'],
  [0x00b2, 'KC_CALC', '计算器', '打开系统计算器'],
  [0x00b3, 'KC_MYCM', '此电脑', '打开资源管理器 / 此电脑'],
  [0x00b4, 'KC_WSCH', '搜索', '浏览器搜索'],
  [0x00b5, 'KC_WHOM', '主页', '浏览器主页'],
  [0x00b6, 'KC_WBAK', '后退', '浏览器后退'],
  [0x00b7, 'KC_WFWD', '前进', '浏览器前进'],
  [0x00b9, 'KC_WREF', '刷新', '浏览器刷新'],
  [0x00bd, 'KC_BRIU', '屏亮+', '提高屏幕亮度'],
  [0x00be, 'KC_BRID', '屏亮-', '降低屏幕亮度'],
];

const LIGHTING_ENTRIES: Array<[number, string, string, string]> = [
  [0x7820, 'RGB_TOG', '灯开关', '开启或关闭 RGB 背光'],
  [0x7821, 'RGB_MOD', '灯效+', '切换到下一个 RGB 灯效'],
  [0x7822, 'RGB_RMOD', '灯效-', '切换到上一个 RGB 灯效'],
  [0x7823, 'RGB_HUI', '色相+', '增加灯效色相'],
  [0x7824, 'RGB_HUD', '色相-', '减小灯效色相'],
  [0x7825, 'RGB_SAI', '饱和+', '增加灯效饱和度'],
  [0x7826, 'RGB_SAD', '饱和-', '降低灯效饱和度'],
  [0x7827, 'RGB_VAI', '亮度+', '提高背光亮度'],
  [0x7828, 'RGB_VAD', '亮度-', '降低背光亮度'],
  [0x7829, 'RGB_SPI', '速度+', '加快灯效动画速度'],
  [0x782a, 'RGB_SPD', '速度-', '减慢灯效动画速度'],
];

const LAYER_ENTRIES: Array<[number, string, string, string]> = [];
for (let i = 0; i < 4; i++) {
  LAYER_ENTRIES.push([0x5220 + i, `MO(${i})`, `MO(${i})`, `按住临时切换至 Layer ${i}`]);
}
for (let i = 0; i < 4; i++) {
  LAYER_ENTRIES.push([0x5260 + i, `TG(${i})`, `TG(${i})`, `开关式切换 Layer ${i}`]);
}
for (let i = 0; i < 4; i++) {
  LAYER_ENTRIES.push([0x5200 + i, `TO(${i})`, `TO(${i})`, `直接跳转至 Layer ${i}`]);
}
for (let i = 0; i < 4; i++) {
  LAYER_ENTRIES.push([0x5240 + i, `DF(${i})`, `DF(${i})`, `设为默认基础层 Layer ${i}`]);
}
for (let i = 0; i < 4; i++) {
  LAYER_ENTRIES.push([0x5280 + i, `OSL(${i})`, `OSL(${i})`, `单次触发 Layer ${i}`]);
}
for (let i = 0; i < 4; i++) {
  LAYER_ENTRIES.push([0x52c0 + i, `TT(${i})`, `TT(${i})`, `按住切换 / 连击锁定 Layer ${i}`]);
}
LAYER_ENTRIES.push([0x7700, 'FN_MO13', 'FN13', 'VIA v11 层切换 FN_MO13 (0x7700)']);
LAYER_ENTRIES.push([0x7701, 'FN_MO23', 'FN23', 'VIA v11 层切换 FN_MO23 (0x7701)']);

// VIA v11 (QMK protocol 11, used by IQUNIX MG series):
// 0x7700 = FN_MO13, 0x7701 = FN_MO23, 0x7702..0x7711 = MACRO(0)..MACRO(15)
export const VIA_V11_MACRO_BASE = 0x7702;

const MACRO_ENTRIES: Array<[number, string, string, string]> = [];
for (let i = 0; i < 16; i++) {
  MACRO_ENTRIES.push([VIA_V11_MACRO_BASE + i, `MACRO(${i})`, `宏 M${i}`, `触发自定义宏槽位 M${i}`]);
}

const SPECIAL_ENTRIES: Array<[number, string, string, string]> = [
  [0x7c00, 'QK_BOOT', '刷机模式', '进入 Bootloader 固件升级模式（慎用）'],
  [0x7c03, 'EE_CLR', '清空配置', '重置键盘 EEPROM 恢复默认（慎用）'],
  [0x5f8a, 'FN_ESC', '恢复默认', 'IQUNIX 原厂 Fn+Esc 组合功能 (0x5F8A)'],
  [0x0104, 'C(A)', 'Ctrl+A', '全选 Ctrl+A'],
  [0x0106, 'C(C)', 'Ctrl+C', '复制 Ctrl+C'],
  [0x0119, 'C(V)', 'Ctrl+V', '粘贴 Ctrl+V'],
  [0x011b, 'C(X)', 'Ctrl+X', '剪切 Ctrl+X'],
  [0x011d, 'C(Z)', 'Ctrl+Z', '撤销 Ctrl+Z'],
  [0x0116, 'C(S)', 'Ctrl+S', '保存 Ctrl+S'],
  [0x0a16, 'SGUI(S)', 'Win截图', 'Win + Shift + S 区域截图'],
  [0x042b, 'A(Tab)', 'Alt+Tab', '切换应用窗口'],
  [0x0807, 'G(D)', 'Win+D', '显示桌面'],
  [0x080f, 'G(L)', 'Win+L', '锁屏'],
];

export const ALL_KEYCODES: KeycodeInfo[] = [
  ...BASIC_ENTRIES.map(([code, qmk, label, title, subLabel]) => ({
    code,
    qmk,
    label,
    subLabel,
    title,
    category: 'basic' as KeyCategory,
  })),
  ...MG65_CUSTOM_KEYCODES.map((c) => ({
    code: c.code,
    qmk: c.shortName,
    label: c.zhShort,
    subLabel: 'IQ',
    title: `${c.zhName} — ${c.description}`,
    category: 'iqunix' as KeyCategory,
  })),
  ...MEDIA_ENTRIES.map(([code, qmk, label, title]) => ({
    code,
    qmk,
    label,
    title,
    category: 'media' as KeyCategory,
  })),
  ...LAYER_ENTRIES.map(([code, qmk, label, title]) => ({
    code,
    qmk,
    label,
    title,
    category: 'layer' as KeyCategory,
  })),
  ...LIGHTING_ENTRIES.map(([code, qmk, label, title]) => ({
    code,
    qmk,
    label,
    title,
    category: 'lighting' as KeyCategory,
  })),
  ...MACRO_ENTRIES.map(([code, qmk, label, title]) => ({
    code,
    qmk,
    label,
    title,
    category: 'macro' as KeyCategory,
  })),
  ...SPECIAL_ENTRIES.map(([code, qmk, label, title]) => ({
    code,
    qmk,
    label,
    title,
    category: 'special' as KeyCategory,
  })),
];

const KEYCODE_MAP = new Map<number, KeycodeInfo>();
for (const k of ALL_KEYCODES) {
  if (!KEYCODE_MAP.has(k.code)) {
    KEYCODE_MAP.set(k.code, k);
  }
}

/**
 * QMK Modifier Bitmask for Modded Basic Keycodes (0x0100 - 0x1FFF):
 * bit 8 (0x0100) = LCtrl
 * bit 9 (0x0200) = LShift
 * bit 10 (0x0400) = LAlt
 * bit 11 (0x0800) = LGui
 * bit 12 (0x1000) = Right-side mods flag
 */
export function buildModKeycode(
  mods: { ctrl?: boolean; shift?: boolean; alt?: boolean; gui?: boolean },
  basicCode: number,
): number {
  let mask = 0;
  if (mods.ctrl) mask |= 0x0100;
  if (mods.shift) mask |= 0x0200;
  if (mods.alt) mask |= 0x0400;
  if (mods.gui) mask |= 0x0800;
  return mask | (basicCode & 0xff);
}

export function describeKeycode(
  code: number,
  customKeycodes: CustomKeycodeDef[] = MG65_CUSTOM_KEYCODES,
): KeycodeInfo {
  if (code === 0xffff) {
    return { code, qmk: 'KC_TRNS', label: '▽', title: '未映射/透明 (0xFFFF)', category: 'basic' };
  }
  // Check model-specific IQUNIX custom keycodes FIRST (MG65 has 13, MG75/MG96 have 12!)
  if (code >= 0x7f00 && code <= 0x7f1f) {
    const custom = customKeycodes.find((c) => c.code === code);
    if (custom) {
      return {
        code: custom.code,
        qmk: custom.shortName,
        label: custom.zhShort,
        subLabel: 'IQ',
        title: `${custom.zhName} — ${custom.description}`,
        category: 'iqunix',
      };
    }
  }
  const direct = KEYCODE_MAP.get(code);
  if (direct) return direct;

  // Decode QMK modified keycodes (0x0100..0x1FFF)
  if (code >= 0x0100 && code <= 0x1fff) {
    const base = code & 0xff;
    const baseInfo = KEYCODE_MAP.get(base);
    const baseLabel = baseInfo ? baseInfo.label : `0x${base.toString(16).toUpperCase()}`;
    const mods: string[] = [];
    if (code & 0x0100) mods.push('C');
    if (code & 0x0200) mods.push('S');
    if (code & 0x0400) mods.push('A');
    if (code & 0x0800) mods.push('W');
    const prefix = mods.join('+');
    return {
      code,
      qmk: `${prefix}(${baseInfo?.qmk ?? baseLabel})`,
      label: `${prefix}+${baseLabel}`,
      title: `组合快捷键: ${mods.map((m) => ({ C: 'Ctrl', S: 'Shift', A: 'Alt', W: 'Win' }[m])).join(' + ')} + ${baseLabel}`,
      category: 'special',
    };
  }

  // Fallback raw hex
  const hex = `0x${code.toString(16).toUpperCase().padStart(4, '0')}`;
  return {
    code,
    qmk: hex,
    label: hex,
    title: `原始键码 ${hex}`,
    category: 'special',
  };
}

/**
 * Map DOM KeyboardEvent.code (e.g. 'KeyA', 'Enter', 'ControlLeft') to QMK Basic Keycode (0x04..0xE7)
 */
export const DOM_CODE_TO_QMK: Record<string, number> = {
  KeyA: 0x04, KeyB: 0x05, KeyC: 0x06, KeyD: 0x07, KeyE: 0x08, KeyF: 0x09,
  KeyG: 0x0a, KeyH: 0x0b, KeyI: 0x0c, KeyJ: 0x0d, KeyK: 0x0e, KeyL: 0x0f,
  KeyM: 0x10, KeyN: 0x11, KeyO: 0x12, KeyP: 0x13, KeyQ: 0x14, KeyR: 0x15,
  KeyS: 0x16, KeyT: 0x17, KeyU: 0x18, KeyV: 0x19, KeyW: 0x1a, KeyX: 0x1b,
  KeyY: 0x1c, KeyZ: 0x1d,
  Digit1: 0x1e, Digit2: 0x1f, Digit3: 0x20, Digit4: 0x21, Digit5: 0x22,
  Digit6: 0x23, Digit7: 0x24, Digit8: 0x25, Digit9: 0x26, Digit0: 0x27,
  Enter: 0x28, Escape: 0x29, Backspace: 0x2a, Tab: 0x2b, Space: 0x2c,
  Minus: 0x2d, Equal: 0x2e, BracketLeft: 0x2f, BracketRight: 0x30, Backslash: 0x31,
  Semicolon: 0x33, Quote: 0x34, Backquote: 0x35, Comma: 0x36, Period: 0x37, Slash: 0x38,
  CapsLock: 0x39,
  F1: 0x3a, F2: 0x3b, F3: 0x3c, F4: 0x3d, F5: 0x3e, F6: 0x3f,
  F7: 0x40, F8: 0x41, F9: 0x42, F10: 0x43, F11: 0x44, F12: 0x45,
  PrintScreen: 0x46, ScrollLock: 0x47, Pause: 0x48,
  Insert: 0x49, Home: 0x4a, PageUp: 0x4b, Delete: 0x4c, End: 0x4d, PageDown: 0x4e,
  ArrowRight: 0x4f, ArrowLeft: 0x50, ArrowDown: 0x51, ArrowUp: 0x52,
  NumLock: 0x53, NumpadDivide: 0x54, NumpadMultiply: 0x55, NumpadSubtract: 0x56,
  NumpadAdd: 0x57, NumpadEnter: 0x58,
  Numpad1: 0x59, Numpad2: 0x5a, Numpad3: 0x5b, Numpad4: 0x5c, Numpad5: 0x5d,
  Numpad6: 0x5e, Numpad7: 0x5f, Numpad8: 0x60, Numpad9: 0x61, Numpad0: 0x62,
  NumpadDecimal: 0x63,
  IntlBackslash: 0x64,
  ContextMenu: 0x65,
  NumpadEqual: 0x67,
  F13: 0x68, F14: 0x69, F15: 0x6a, F16: 0x6b,
  F17: 0x6c, F18: 0x6d, F19: 0x6e, F20: 0x6f,
  ControlLeft: 0xe0, ShiftLeft: 0xe1, AltLeft: 0xe2, MetaLeft: 0xe3,
  ControlRight: 0xe4, ShiftRight: 0xe5, AltRight: 0xe6, MetaRight: 0xe7,
};

const MAC_KEY_LABELS: Record<number, string> = {
  0x00e0: '⌃ LCtrl',
  0x00e1: '⇧ LShift',
  0x00e2: '⌥ LOpt',
  0x00e3: '⌘ LCmd',
  0x00e4: '⌃ RCtrl',
  0x00e5: '⇧ RShift',
  0x00e6: '⌥ ROpt',
  0x00e7: '⌘ RCmd',
};

export function formatPlatformKeyLabel(code: number, isMac: boolean): string {
  if (isMac && MAC_KEY_LABELS[code]) {
    return MAC_KEY_LABELS[code];
  }
  return describeKeycode(code).label;
}
