import type {
  CustomKeycodeDef,
  KeycapVisualSpec,
  MgModelId,
  MgModelSpec,
  MgSeries,
  PhysicalKey,
  XClusterArmDef,
} from './types';
import { MG65_CUSTOM_KEYCODES, MG65_KEYS } from './mg65-layout';

/**
 * MG75 & MG96 share 12 custom keycodes (0x7F00..0x7F0B):
 * Unlike MG65, they have a dedicated F1-F12 row so there is no KEY_CHANGE at 0x7F07.
 */
export const MG75_96_CUSTOM_KEYCODES: CustomKeycodeDef[] = [
  { index: 0, code: 0x7f00, rawName: '2.4G MODE', shortName: '2.4G MODE', zhName: '2.4G 无线模式', zhShort: '2.4G', description: '切换键盘输出至 2.4GHz 接收器连接' },
  { index: 1, code: 0x7f01, rawName: 'Bluetooth 1', shortName: 'BT 1', zhName: '蓝牙设备 1', zhShort: '蓝牙1', description: '切换或配对蓝牙通道 1' },
  { index: 2, code: 0x7f02, rawName: 'Bluetooth 2', shortName: 'BT 2', zhName: '蓝牙设备 2', zhShort: '蓝牙2', description: '切换或配对蓝牙通道 2' },
  { index: 3, code: 0x7f03, rawName: 'Bluetooth 3', shortName: 'BT 3', zhName: '蓝牙设备 3', zhShort: '蓝牙3', description: '切换或配对蓝牙通道 3' },
  { index: 4, code: 0x7f04, rawName: 'USB MODE', shortName: 'USB MODE', zhName: 'USB 有线模式', zhShort: 'USB', description: '切换键盘至 USB 有线直连模式' },
  { index: 5, code: 0x7f05, rawName: 'LOCK WIN KEY', shortName: 'WINLOCK', zhName: '锁定 Win 键', zhShort: '锁Win', description: '游戏时防止误触 Windows 徽标键' },
  { index: 6, code: 0x7f06, rawName: 'MAC WIN CHANGE', shortName: 'WINMAC', zhName: 'Win / Mac 切换', zhShort: 'Win/Mac', description: '在 Windows 与 macOS 键位布局之间切换' },
  { index: 7, code: 0x7f07, rawName: 'KEY SCAN DELAY', shortName: 'KSDELAY', zhName: '按键扫描延迟', zhShort: '扫描延迟', description: '切换键盘去抖/低延迟扫描模式' },
  { index: 8, code: 0x7f08, rawName: 'BATTERY STATUS', shortName: 'BATTST', zhName: '电量灯效查询', zhShort: '查电量', description: '通过数字区背光显示当前剩余电量' },
  { index: 9, code: 0x7f09, rawName: 'KEYBOARD SLLEP', shortName: 'KB SLEEP', zhName: '键盘休眠控制', zhShort: '休眠', description: '切换无线模式下的自动休眠策略' },
  { index: 10, code: 0x7f0a, rawName: 'LED LOGO MODE', shortName: 'LOMODE', zhName: 'Logo 灯效模式', zhShort: 'Logo灯效', description: '切换键盘 Logo 指示灯动画模式' },
  { index: 11, code: 0x7f0b, rawName: 'LED LOGO COLOUR', shortName: 'LOCOLOUR', zhName: 'Logo 灯颜色', zhShort: 'Logo换色', description: '切换键盘 Logo 指示灯颜色' },
];

function k(
  row: number,
  col: number,
  x: number,
  y: number,
  w: number,
  h: number,
  zone: PhysicalKey['zone'],
  defaultHint: string,
): PhysicalKey {
  return { id: `${row},${col}`, row, col, x, y, w, h, zone, defaultHint };
}

// ============================================================================
// Common alpha / modifier visuals shared across MG65, MG75, MG96
// ============================================================================
const COMMON_VISUALS: Record<string, KeycapVisualSpec> = {
  // Alpha block (Q..P, A..L, Z..M)
  '2,1': { kind: 'alpha', label: 'Q' },
  '2,2': { kind: 'alpha', label: 'W' },
  '2,3': { kind: 'alpha', label: 'E' },
  '2,4': { kind: 'alpha', label: 'R' },
  '2,5': { kind: 'alpha', label: 'T' },
  '2,6': { kind: 'alpha', label: 'Y' },
  '2,7': { kind: 'alpha', label: 'U' },
  '2,8': { kind: 'alpha', label: 'I' },
  '2,9': { kind: 'alpha', label: 'O' },
  '2,10': { kind: 'alpha', label: 'P' },
  '2,11': { kind: 'dual', top: '{', bot: '[' },
  '2,12': { kind: 'dual', top: '}', bot: ']' },
  '2,13': { kind: 'dual', top: '|', bot: '\\' },

  '3,1': { kind: 'alpha', label: 'A' },
  '3,2': { kind: 'alpha', label: 'S' },
  '3,3': { kind: 'alpha', label: 'D' },
  '3,4': { kind: 'alpha', label: 'F', homing: true },
  '3,5': { kind: 'alpha', label: 'G' },
  '3,6': { kind: 'alpha', label: 'H' },
  '3,7': { kind: 'alpha', label: 'J', homing: true },
  '3,8': { kind: 'alpha', label: 'K' },
  '3,9': { kind: 'alpha', label: 'L' },
  '3,10': { kind: 'dual', top: ':', bot: ';' },
  '3,11': { kind: 'dual', top: '"', bot: "'" },

  '4,2': { kind: 'alpha', label: 'Z' },
  '4,3': { kind: 'alpha', label: 'X' },
  '4,4': { kind: 'alpha', label: 'C' },
  '4,5': { kind: 'alpha', label: 'V' },
  '4,6': { kind: 'alpha', label: 'B' },
  '4,7': { kind: 'alpha', label: 'N' },
  '4,8': { kind: 'alpha', label: 'M' },
  '4,9': { kind: 'dual', top: '<', bot: ',' },
  '4,10': { kind: 'dual', top: '>', bot: '.' },
  '4,11': { kind: 'dual', top: '?', bot: '/' },

  // Shared modifiers & arrows
  '1,13': { kind: 'hatch-mod', label: 'BACKSPACE' },
  '2,0': { kind: 'mod-line', label: '| TAB |' },
  '3,0': { kind: 'mod-line', label: 'CAPSLOCK', dashed: true },
  '3,13': { kind: 'enter', label: 'ENTER' },
  '4,0': { kind: 'shift', side: 'left' },
  '4,13': { kind: 'shift', side: 'right' },
  '5,0': { kind: 'mod-line', label: 'CTRL' },
  '5,1': { kind: 'mod-line', label: 'OPT' },
  '5,2': { kind: 'mod-line', label: 'CMD' },
  '5,5': { kind: 'space' },
  '5,9': { kind: 'mod-line', label: 'CMD' },
  '7,14': { kind: 'mod-line', label: 'FN' },
  '5,12': { kind: 'mod-line', label: 'OPT' },
  '4,14': { kind: 'arrow', arrowRot: 0 },
  '5,15': { kind: 'arrow', arrowRot: 90 },
  '5,14': { kind: 'arrow', arrowRot: 180 },
  '5,13': { kind: 'arrow', arrowRot: 270 },
};

const F_ROW_MAC_VISUALS: Record<string, KeycapVisualSpec> = {
  '0,1': { kind: 'f-mac', top: 'F1', sub: '☼' },
  '0,2': { kind: 'f-mac', top: 'F2', sub: '☀' },
  '0,3': { kind: 'f-mac', top: 'F3', sub: '⊞' },
  '0,4': { kind: 'f-mac', top: 'F4', sub: '⌕' },
  '0,5': { kind: 'f-mac', top: 'F5', sub: '🎙' },
  '0,6': { kind: 'f-mac', top: 'F6', sub: '☾' },
  '0,7': { kind: 'f-mac', top: 'F7', sub: '◁◁' },
  '0,8': { kind: 'f-mac', top: 'F8', sub: '▷||' },
  '0,9': { kind: 'f-mac', top: 'F9', sub: '▷▷' },
  '0,10': { kind: 'f-mac', top: 'F10', sub: '🔇' },
  '0,11': { kind: 'f-mac', top: 'F11', sub: '🔈' },
  '0,12': { kind: 'f-mac', top: 'F12', sub: '🔊' },
};

const PLAIN_NUM_VISUALS: Record<string, KeycapVisualSpec> = {
  '1,0': { kind: 'dual', top: '~', bot: '`' },
  '1,1': { kind: 'dual', top: '!', bot: '1' },
  '1,2': { kind: 'dual', top: '@', bot: '2' },
  '1,3': { kind: 'dual', top: '#', bot: '3' },
  '1,4': { kind: 'dual', top: '$', bot: '4' },
  '1,5': { kind: 'dual', top: '%', bot: '5' },
  '1,6': { kind: 'dual', top: '^', bot: '6' },
  '1,7': { kind: 'dual', top: '&', bot: '7' },
  '1,8': { kind: 'dual', top: '*', bot: '8' },
  '1,9': { kind: 'dual', top: '(', bot: '9' },
  '1,10': { kind: 'dual', top: ')', bot: '0' },
  '1,11': { kind: 'dual', top: '_', bot: '-' },
  '1,12': { kind: 'dual', top: '+', bot: '=' },
};

const COMMON_FACTORY_L0: Record<string, number> = {
  '1,0': 0x35, '1,1': 0x1e, '1,2': 0x1f, '1,3': 0x20, '1,4': 0x21, '1,5': 0x22,
  '1,6': 0x23, '1,7': 0x24, '1,8': 0x25, '1,9': 0x26, '1,10': 0x27, '1,11': 0x2d,
  '1,12': 0x2e, '1,13': 0x2a,
  '2,0': 0x2b, '2,1': 0x14, '2,2': 0x1a, '2,3': 0x08, '2,4': 0x15, '2,5': 0x17,
  '2,6': 0x1c, '2,7': 0x18, '2,8': 0x0c, '2,9': 0x12, '2,10': 0x13, '2,11': 0x2f,
  '2,12': 0x30, '2,13': 0x31,
  '3,0': 0x39, '3,1': 0x04, '3,2': 0x16, '3,3': 0x07, '3,4': 0x09, '3,5': 0x0a,
  '3,6': 0x0b, '3,7': 0x0d, '3,8': 0x0e, '3,9': 0x0f, '3,10': 0x33, '3,11': 0x34,
  '3,13': 0x28,
  '4,0': 0xe1, '4,2': 0x1d, '4,3': 0x1b, '4,4': 0x06, '4,5': 0x19, '4,6': 0x05,
  '4,7': 0x11, '4,8': 0x10, '4,9': 0x36, '4,10': 0x37, '4,11': 0x38, '4,13': 0xe5,
  '4,14': 0x52,
  '5,0': 0xe0, '5,1': 0xe3, '5,2': 0xe2, '5,5': 0x2c, '5,9': 0xe6, '7,14': 0x5221,
  '5,12': 0xe4, '5,13': 0x50, '5,14': 0x51, '5,15': 0x4f,
};

// ============================================================================
// 1. MG65 / MG65 Pro (16u x 5u main = 63 keys; Pro adds e0 + 4 X-arms = 67 keys)
// ============================================================================
const MG65_MAIN_KEYS = MG65_KEYS.filter((item) => item.zone !== 'media');
const MG65_X_ARMS: XClusterArmDef[] = [
  { id: '0,14', row: 0, col: 14, quadrant: 'tl', glyph: '‹', defaultHint: 'PREV' },
  { id: '0,13', row: 0, col: 13, quadrant: 'tr', glyph: '›', defaultHint: 'NEXT' },
  { id: '0,11', row: 0, col: 11, quadrant: 'bl', glyph: '×', defaultHint: 'PLAY' },
  { id: '0,12', row: 0, col: 12, quadrant: 'br', glyph: '○', defaultHint: 'MUTE' },
];

const MG65_VISUALS: Record<string, KeycapVisualSpec> = {
  ...COMMON_VISUALS,
  '6,14': { kind: 'mod-line', label: 'ESCAPE' },
  '1,1': { kind: 'num-mac', top: '!', bot: '1', sub: '☼' },
  '1,2': { kind: 'num-mac', top: '@', bot: '2', sub: '☀' },
  '1,3': { kind: 'num-mac', top: '#', bot: '3', sub: '⊞' },
  '1,4': { kind: 'num-mac', top: '$', bot: '4', sub: '⌕' },
  '1,5': { kind: 'num-mac', top: '%', bot: '5', sub: '🎙' },
  '1,6': { kind: 'num-mac', top: '^', bot: '6', sub: '☾' },
  '1,7': { kind: 'num-mac', top: '&', bot: '7', sub: '◁◁' },
  '1,8': { kind: 'num-mac', top: '*', bot: '8', sub: '▷||' },
  '1,9': { kind: 'num-mac', top: '(', bot: '9', sub: '▷▷' },
  '1,10': { kind: 'num-mac', top: ')', bot: '0', sub: '🔇' },
  '1,11': { kind: 'num-mac', top: '_', bot: '-', sub: '🔈' },
  '1,12': { kind: 'num-mac', top: '+', bot: '=', sub: '🔊' },
  '1,14': { kind: 'copper-x' },
  '1,15': { kind: 'mod-line', label: 'INS' },
  '3,14': { kind: 'mod-line', label: 'HOME' },
  '3,15': { kind: 'mod-line', label: 'END' },
};

const MG65_FACTORY_L0: Record<string, number> = {
  ...COMMON_FACTORY_L0,
  '6,14': 0x29,
  '1,14': 0x4c,
  '1,15': 0x49,
  '3,14': 0x4a,
  '3,15': 0x4d,
};

// ============================================================================
// 2. MG75 / MG75 Pro (16u x 6u main = 80 keys; Pro adds e0 + 4 X-arms = 84 keys)
//    Parsed directly from MG75-J..SB.json & verified against mg75pro.jpeg
// ============================================================================
const MG75_MAIN_KEYS: PhysicalKey[] = [
  // Row 0 (y = 0): F-Row
  k(6, 14, 0, 0, 1, 1, 'accent', 'ESC'),
  k(0, 1, 1, 0, 1, 1, 'alpha', 'F1'),
  k(0, 2, 2, 0, 1, 1, 'alpha', 'F2'),
  k(0, 3, 3, 0, 1, 1, 'alpha', 'F3'),
  k(0, 4, 4, 0, 1, 1, 'alpha', 'F4'),
  k(0, 5, 5, 0, 1, 1, 'alpha', 'F5'),
  k(0, 6, 6, 0, 1, 1, 'alpha', 'F6'),
  k(0, 7, 7, 0, 1, 1, 'alpha', 'F7'),
  k(0, 8, 8, 0, 1, 1, 'alpha', 'F8'),
  k(0, 9, 9, 0, 1, 1, 'alpha', 'F9'),
  k(0, 10, 10, 0, 1, 1, 'alpha', 'F10'),
  k(0, 11, 11, 0, 1, 1, 'alpha', 'F11'),
  k(0, 12, 12, 0, 1, 1, 'alpha', 'F12'),
  k(0, 13, 13, 0, 1, 1, 'mod', 'PRT'),
  k(1, 14, 14, 0, 1, 1, 'mod', 'DEL'),
  k(2, 14, 15, 0, 1, 1, 'accent', 'X'),

  // Row 1 (y = 1): Number Row
  k(1, 0, 0, 1, 1, 1, 'alpha', '`'),
  k(1, 1, 1, 1, 1, 1, 'alpha', '1'),
  k(1, 2, 2, 1, 1, 1, 'alpha', '2'),
  k(1, 3, 3, 1, 1, 1, 'alpha', '3'),
  k(1, 4, 4, 1, 1, 1, 'alpha', '4'),
  k(1, 5, 5, 1, 1, 1, 'alpha', '5'),
  k(1, 6, 6, 1, 1, 1, 'alpha', '6'),
  k(1, 7, 7, 1, 1, 1, 'alpha', '7'),
  k(1, 8, 8, 1, 1, 1, 'alpha', '8'),
  k(1, 9, 9, 1, 1, 1, 'alpha', '9'),
  k(1, 10, 10, 1, 1, 1, 'alpha', '0'),
  k(1, 11, 11, 1, 1, 1, 'alpha', '-'),
  k(1, 12, 12, 1, 1, 1, 'alpha', '='),
  k(1, 13, 13, 1, 2, 1, 'mod', 'BKSP'),
  k(1, 15, 15, 1, 1, 1, 'mod', 'HOME'),

  // Row 2 (y = 2): QWERTY
  k(2, 0, 0, 2, 1.5, 1, 'mod', 'TAB'),
  k(2, 1, 1.5, 2, 1, 1, 'alpha', 'Q'),
  k(2, 2, 2.5, 2, 1, 1, 'alpha', 'W'),
  k(2, 3, 3.5, 2, 1, 1, 'alpha', 'E'),
  k(2, 4, 4.5, 2, 1, 1, 'alpha', 'R'),
  k(2, 5, 5.5, 2, 1, 1, 'alpha', 'T'),
  k(2, 6, 6.5, 2, 1, 1, 'alpha', 'Y'),
  k(2, 7, 7.5, 2, 1, 1, 'alpha', 'U'),
  k(2, 8, 8.5, 2, 1, 1, 'alpha', 'I'),
  k(2, 9, 9.5, 2, 1, 1, 'alpha', 'O'),
  k(2, 10, 10.5, 2, 1, 1, 'alpha', 'P'),
  k(2, 11, 11.5, 2, 1, 1, 'alpha', '['),
  k(2, 12, 12.5, 2, 1, 1, 'alpha', ']'),
  k(2, 13, 13.5, 2, 1.5, 1, 'mod', '\\'),
  k(2, 15, 15, 2, 1, 1, 'mod', 'END'),

  // Row 3 (y = 3): ASDF
  k(3, 0, 0, 3, 1.75, 1, 'mod', 'CAPS'),
  k(3, 1, 1.75, 3, 1, 1, 'alpha', 'A'),
  k(3, 2, 2.75, 3, 1, 1, 'alpha', 'S'),
  k(3, 3, 3.75, 3, 1, 1, 'alpha', 'D'),
  k(3, 4, 4.75, 3, 1, 1, 'alpha', 'F'),
  k(3, 5, 5.75, 3, 1, 1, 'alpha', 'G'),
  k(3, 6, 6.75, 3, 1, 1, 'alpha', 'H'),
  k(3, 7, 7.75, 3, 1, 1, 'alpha', 'J'),
  k(3, 8, 8.75, 3, 1, 1, 'alpha', 'K'),
  k(3, 9, 9.75, 3, 1, 1, 'alpha', 'L'),
  k(3, 10, 10.75, 3, 1, 1, 'alpha', ';'),
  k(3, 11, 11.75, 3, 1, 1, 'alpha', "'"),
  k(3, 13, 12.75, 3, 2.25, 1, 'accent', 'ENTER'),
  k(3, 14, 15, 3, 1, 1, 'mod', 'PGUP'),

  // Row 4 (y = 4): ZXCV
  k(4, 0, 0, 4, 2.25, 1, 'mod', 'SHIFT'),
  k(4, 2, 2.25, 4, 1, 1, 'alpha', 'Z'),
  k(4, 3, 3.25, 4, 1, 1, 'alpha', 'X'),
  k(4, 4, 4.25, 4, 1, 1, 'alpha', 'C'),
  k(4, 5, 5.25, 4, 1, 1, 'alpha', 'V'),
  k(4, 6, 6.25, 4, 1, 1, 'alpha', 'B'),
  k(4, 7, 7.25, 4, 1, 1, 'alpha', 'N'),
  k(4, 8, 8.25, 4, 1, 1, 'alpha', 'M'),
  k(4, 9, 9.25, 4, 1, 1, 'alpha', ','),
  k(4, 10, 10.25, 4, 1, 1, 'alpha', '.'),
  k(4, 11, 11.25, 4, 1, 1, 'alpha', '/'),
  k(4, 13, 12.25, 4, 1.75, 1, 'mod', 'RSHFT'),
  k(4, 14, 14, 4, 1, 1, 'mod', '↑'),
  k(3, 15, 15, 4, 1, 1, 'mod', 'PGDN'),

  // Row 5 (y = 5): Bottom Row
  k(5, 0, 0, 5, 1.25, 1, 'mod', 'CTRL'),
  k(5, 1, 1.25, 5, 1.25, 1, 'mod', 'OPT'),
  k(5, 2, 2.5, 5, 1.25, 1, 'mod', 'CMD'),
  k(5, 5, 3.75, 5, 6.25, 1, 'alpha', 'SPACE'),
  k(5, 9, 10, 5, 1, 1, 'mod', 'CMD'),
  k(7, 14, 11, 5, 1, 1, 'accent', 'FN'),
  k(5, 12, 12, 5, 1, 1, 'mod', 'OPT'),
  k(5, 13, 13, 5, 1, 1, 'mod', '←'),
  k(5, 14, 14, 5, 1, 1, 'mod', '↓'),
  k(5, 15, 15, 5, 1, 1, 'mod', '→'),
];

const MG75_X_ARMS: XClusterArmDef[] = [
  { id: '5,8', row: 5, col: 8, quadrant: 'tl', glyph: '‹', defaultHint: 'PREV' },
  { id: '5,7', row: 5, col: 7, quadrant: 'tr', glyph: '›', defaultHint: 'NEXT' },
  { id: '5,11', row: 5, col: 11, quadrant: 'bl', glyph: '×', defaultHint: 'PLAY' },
  { id: '5,6', row: 5, col: 6, quadrant: 'br', glyph: '○', defaultHint: 'MUTE' },
];

const MG75_VISUALS: Record<string, KeycapVisualSpec> = {
  ...COMMON_VISUALS,
  ...F_ROW_MAC_VISUALS,
  ...PLAIN_NUM_VISUALS,
  '6,14': { kind: 'mod-line', label: 'ESCAPE' },
  '0,13': { kind: 'mod-bracket', label: 'PRT' },
  '1,14': { kind: 'mod-bracket', label: 'DEL' },
  '2,14': { kind: 'cream-x' },
  '1,15': { kind: 'mod-line', label: 'HOME' },
  '2,15': { kind: 'mod-line', label: 'END' },
  '3,14': { kind: 'mod-line', label: 'PGUP' },
  '3,15': { kind: 'mod-line', label: 'PGDN' },
};

const MG75_FACTORY_L0: Record<string, number> = {
  ...COMMON_FACTORY_L0,
  '6,14': 0x29,
  '0,1': 0x3a, '0,2': 0x3b, '0,3': 0x3c, '0,4': 0x3d, '0,5': 0x3e, '0,6': 0x3f,
  '0,7': 0x40, '0,8': 0x41, '0,9': 0x42, '0,10': 0x43, '0,11': 0x44, '0,12': 0x45,
  '0,13': 0x46, '1,14': 0x4c, '2,14': 0x49,
  '1,15': 0x4a, '2,15': 0x4d, '3,14': 0x4b, '3,15': 0x4e,
};

// ============================================================================
// 3. MG96 / MG96 Pro (19u x 6u main = 96 keys; Pro adds e1 + 4 X-arms = 100 keys)
//    Parsed directly from MG96-USB.json & verified against mg96pro.jpeg
// ============================================================================
const MG96_MAIN_KEYS: PhysicalKey[] = [
  // Row 0 (y = 0): F-Row + Nav Cluster above Numpad
  k(7, 13, 0, 0, 1, 1, 'accent', 'ESC'),
  k(0, 1, 1, 0, 1, 1, 'alpha', 'F1'),
  k(0, 2, 2, 0, 1, 1, 'alpha', 'F2'),
  k(0, 3, 3, 0, 1, 1, 'alpha', 'F3'),
  k(0, 4, 4, 0, 1, 1, 'alpha', 'F4'),
  k(0, 5, 5, 0, 1, 1, 'alpha', 'F5'),
  k(0, 6, 6, 0, 1, 1, 'alpha', 'F6'),
  k(0, 7, 7, 0, 1, 1, 'alpha', 'F7'),
  k(0, 8, 8, 0, 1, 1, 'alpha', 'F8'),
  k(0, 9, 9, 0, 1, 1, 'alpha', 'F9'),
  k(0, 10, 10, 0, 1, 1, 'alpha', 'F10'),
  k(0, 11, 11, 0, 1, 1, 'alpha', 'F11'),
  k(0, 12, 12, 0, 1, 1, 'alpha', 'F12'),
  k(0, 13, 13, 0, 1, 1, 'mod', 'PRT'),
  k(0, 14, 14, 0, 1, 1, 'mod', 'DEL'),
  k(2, 14, 15, 0, 1, 1, 'mod', 'HOME'),
  k(1, 14, 16, 0, 1, 1, 'mod', 'END'),
  k(3, 14, 17, 0, 1, 1, 'mod', 'PGUP'),
  k(3, 15, 18, 0, 1, 1, 'mod', 'PGDN'),

  // Row 1 (y = 1): Number Row + Numpad Top (NUM / * -)
  k(1, 0, 0, 1, 1, 1, 'alpha', '`'),
  k(1, 1, 1, 1, 1, 1, 'alpha', '1'),
  k(1, 2, 2, 1, 1, 1, 'alpha', '2'),
  k(1, 3, 3, 1, 1, 1, 'alpha', '3'),
  k(1, 4, 4, 1, 1, 1, 'alpha', '4'),
  k(1, 5, 5, 1, 1, 1, 'alpha', '5'),
  k(1, 6, 6, 1, 1, 1, 'alpha', '6'),
  k(1, 7, 7, 1, 1, 1, 'alpha', '7'),
  k(1, 8, 8, 1, 1, 1, 'alpha', '8'),
  k(1, 9, 9, 1, 1, 1, 'alpha', '9'),
  k(1, 10, 10, 1, 1, 1, 'alpha', '0'),
  k(1, 11, 11, 1, 1, 1, 'alpha', '-'),
  k(1, 12, 12, 1, 1, 1, 'alpha', '='),
  k(1, 13, 13, 1, 2, 1, 'mod', 'BKSP'),
  k(6, 0, 15, 1, 1, 1, 'mod', 'NUM'),
  k(6, 1, 16, 1, 1, 1, 'mod', '/'),
  k(6, 2, 17, 1, 1, 1, 'mod', '*'),
  k(6, 3, 18, 1, 1, 1, 'mod', '-'),

  // Row 2 (y = 2): QWERTY + Numpad 7 8 9 +(2U tall)
  k(2, 0, 0, 2, 1.5, 1, 'mod', 'TAB'),
  k(2, 1, 1.5, 2, 1, 1, 'alpha', 'Q'),
  k(2, 2, 2.5, 2, 1, 1, 'alpha', 'W'),
  k(2, 3, 3.5, 2, 1, 1, 'alpha', 'E'),
  k(2, 4, 4.5, 2, 1, 1, 'alpha', 'R'),
  k(2, 5, 5.5, 2, 1, 1, 'alpha', 'T'),
  k(2, 6, 6.5, 2, 1, 1, 'alpha', 'Y'),
  k(2, 7, 7.5, 2, 1, 1, 'alpha', 'U'),
  k(2, 8, 8.5, 2, 1, 1, 'alpha', 'I'),
  k(2, 9, 9.5, 2, 1, 1, 'alpha', 'O'),
  k(2, 10, 10.5, 2, 1, 1, 'alpha', 'P'),
  k(2, 11, 11.5, 2, 1, 1, 'alpha', '['),
  k(2, 12, 12.5, 2, 1, 1, 'alpha', ']'),
  k(2, 13, 13.5, 2, 1.5, 1, 'mod', '\\'),
  k(6, 4, 15, 2, 1, 1, 'alpha', '7'),
  k(6, 5, 16, 2, 1, 1, 'alpha', '8'),
  k(6, 6, 17, 2, 1, 1, 'alpha', '9'),
  k(6, 10, 18, 2, 1, 2, 'mod', '+'),

  // Row 3 (y = 3): ASDF + Numpad 4 5 6
  k(3, 0, 0, 3, 1.75, 1, 'mod', 'CAPS'),
  k(3, 1, 1.75, 3, 1, 1, 'alpha', 'A'),
  k(3, 2, 2.75, 3, 1, 1, 'alpha', 'S'),
  k(3, 3, 3.75, 3, 1, 1, 'alpha', 'D'),
  k(3, 4, 4.75, 3, 1, 1, 'alpha', 'F'),
  k(3, 5, 5.75, 3, 1, 1, 'alpha', 'G'),
  k(3, 6, 6.75, 3, 1, 1, 'alpha', 'H'),
  k(3, 7, 7.75, 3, 1, 1, 'alpha', 'J'),
  k(3, 8, 8.75, 3, 1, 1, 'alpha', 'K'),
  k(3, 9, 9.75, 3, 1, 1, 'alpha', 'L'),
  k(3, 10, 10.75, 3, 1, 1, 'alpha', ';'),
  k(3, 11, 11.75, 3, 1, 1, 'alpha', "'"),
  k(3, 13, 12.75, 3, 2.25, 1, 'accent', 'ENTER'),
  k(6, 7, 15, 3, 1, 1, 'alpha', '4'),
  k(6, 8, 16, 3, 1, 1, 'alpha', '5'),
  k(6, 9, 17, 3, 1, 1, 'alpha', '6'),

  // Row 4 (y = 4): ZXCV + Up + Numpad 1 2 3 ENTER(2U tall)
  k(4, 0, 0, 4, 2.25, 1, 'mod', 'SHIFT'),
  k(4, 2, 2.25, 4, 1, 1, 'alpha', 'Z'),
  k(4, 3, 3.25, 4, 1, 1, 'alpha', 'X'),
  k(4, 4, 4.25, 4, 1, 1, 'alpha', 'C'),
  k(4, 5, 5.25, 4, 1, 1, 'alpha', 'V'),
  k(4, 6, 6.25, 4, 1, 1, 'alpha', 'B'),
  k(4, 7, 7.25, 4, 1, 1, 'alpha', 'N'),
  k(4, 8, 8.25, 4, 1, 1, 'alpha', 'M'),
  k(4, 9, 9.25, 4, 1, 1, 'alpha', ','),
  k(4, 10, 10.25, 4, 1, 1, 'alpha', '.'),
  k(4, 11, 11.25, 4, 1, 1, 'alpha', '/'),
  k(4, 13, 12.25, 4, 1.75, 1, 'mod', 'RSHFT'),
  k(4, 14, 14, 4, 1, 1, 'mod', '↑'),
  k(4, 15, 15, 4, 1, 1, 'alpha', '1'),
  k(6, 11, 16, 4, 1, 1, 'alpha', '2'),
  k(6, 12, 17, 4, 1, 1, 'alpha', '3'),
  k(6, 15, 18, 4, 1, 2, 'accent', 'NUM↵'),

  // Row 5 (y = 5): Bottom Row + Arrows + Numpad 0 .
  k(5, 0, 0, 5, 1.25, 1, 'mod', 'CTRL'),
  k(5, 1, 1.25, 5, 1.25, 1, 'mod', 'OPT'),
  k(5, 2, 2.5, 5, 1.25, 1, 'mod', 'CMD'),
  k(5, 5, 3.75, 5, 6.25, 1, 'alpha', 'SPACE'),
  k(5, 9, 10, 5, 1, 1, 'mod', 'CMD'),
  k(7, 14, 11, 5, 1, 1, 'accent', 'FN'),
  k(5, 12, 12, 5, 1, 1, 'mod', 'OPT'),
  k(5, 13, 13, 5, 1, 1, 'mod', '←'),
  k(5, 14, 14, 5, 1, 1, 'mod', '↓'),
  k(5, 15, 15, 5, 1, 1, 'mod', '→'),
  k(6, 13, 16, 5, 1, 1, 'alpha', '0'),
  k(6, 14, 17, 5, 1, 1, 'alpha', '.'),
];

const MG96_X_ARMS: XClusterArmDef[] = [
  { id: '5,6', row: 5, col: 6, quadrant: 'tl', glyph: '‹', defaultHint: 'PREV' },
  { id: '5,11', row: 5, col: 11, quadrant: 'tr', glyph: '›', defaultHint: 'NEXT' },
  { id: '5,7', row: 5, col: 7, quadrant: 'bl', glyph: '×', defaultHint: 'PLAY' },
  { id: '5,8', row: 5, col: 8, quadrant: 'br', glyph: '○', defaultHint: 'MUTE' },
];

const MG96_VISUALS: Record<string, KeycapVisualSpec> = {
  ...COMMON_VISUALS,
  ...F_ROW_MAC_VISUALS,
  ...PLAIN_NUM_VISUALS,
  '7,13': { kind: 'mod-line', label: 'ESCAPE' },
  '0,13': { kind: 'mod-bracket', label: 'PRT' },
  '0,14': { kind: 'mod-bracket', label: 'DEL' },
  '2,14': { kind: 'hatch-mod', label: 'HOME' },
  '1,14': { kind: 'hatch-mod', label: 'END' },
  '3,14': { kind: 'mod-line', label: 'PGUP' },
  '3,15': { kind: 'mod-line', label: 'PGDN' },
  // Numpad
  '6,0': { kind: 'mod-line', label: 'NUM' },
  '6,1': { kind: 'alpha', label: '/' },
  '6,2': { kind: 'alpha', label: '*' },
  '6,3': { kind: 'alpha', label: '-' },
  '6,4': { kind: 'numpad-sub', top: '7', sub: 'HOME' },
  '6,5': { kind: 'numpad-sub', top: '8', sub: '△' },
  '6,6': { kind: 'numpad-sub', top: '9', sub: 'PGUP' },
  '6,10': { kind: 'alpha', label: '+' },
  '6,7': { kind: 'numpad-sub', top: '4', sub: '◁' },
  '6,8': { kind: 'alpha', label: '5', homing: true },
  '6,9': { kind: 'numpad-sub', top: '6', sub: '▷' },
  '4,15': { kind: 'numpad-sub', top: '1', sub: 'END' },
  '6,11': { kind: 'numpad-sub', top: '2', sub: '▽' },
  '6,12': { kind: 'numpad-sub', top: '3', sub: 'PGDN' },
  '6,15': { kind: 'hatch-mod', label: 'ENTER' },
  '6,13': { kind: 'numpad-sub', top: '0', sub: 'INS' },
  '6,14': { kind: 'numpad-sub', top: '.', sub: 'DEL' },
};

const MG96_FACTORY_L0: Record<string, number> = {
  ...COMMON_FACTORY_L0,
  '7,13': 0x29,
  '0,1': 0x3a, '0,2': 0x3b, '0,3': 0x3c, '0,4': 0x3d, '0,5': 0x3e, '0,6': 0x3f,
  '0,7': 0x40, '0,8': 0x41, '0,9': 0x42, '0,10': 0x43, '0,11': 0x44, '0,12': 0x45,
  '0,13': 0x46, '0,14': 0x4c, '2,14': 0x4a, '1,14': 0x4d, '3,14': 0x4b, '3,15': 0x4e,
  '6,0': 0x53, '6,1': 0x54, '6,2': 0x55, '6,3': 0x56,
  '6,4': 0x5f, '6,5': 0x60, '6,6': 0x61, '6,10': 0x57,
  '6,7': 0x5c, '6,8': 0x5d, '6,9': 0x5e,
  '4,15': 0x59, '6,11': 0x5a, '6,12': 0x5b, '6,15': 0x58,
  '6,13': 0x62, '6,14': 0x63,
};

function armsToPhysicalKeys(arms: XClusterArmDef[], mainCols: number, mainRows: number): PhysicalKey[] {
  const baseY = mainRows === 6 ? 2.1 : 1.9;
  return arms.map((arm) => ({
    id: arm.id,
    row: arm.row,
    col: arm.col,
    x: mainCols + (arm.quadrant === 'tl' || arm.quadrant === 'bl' ? 0.45 : 1.45),
    y: baseY + (arm.quadrant === 'tl' || arm.quadrant === 'tr' ? 0 : 1.0),
    w: 1,
    h: 1,
    zone: 'media',
    defaultHint: arm.defaultHint,
  }));
}

function makeModel(
  id: MgModelId,
  series: MgSeries,
  name: string,
  subtitle: string,
  hasProSidebar: boolean,
  mainCols: number,
  mainRows: number,
  unitSize: number,
  encoderId: number,
  rollerEngraving: string,
  mainKeys: PhysicalKey[],
  xClusterArms: XClusterArmDef[],
  customKeycodes: CustomKeycodeDef[],
  factoryL0Codes: Record<string, number>,
  keycapVisuals: Record<string, KeycapVisualSpec>,
): MgModelSpec {
  const xKeys = hasProSidebar ? armsToPhysicalKeys(xClusterArms, mainCols, mainRows) : [];
  return {
    id,
    series,
    name,
    subtitle,
    hasProSidebar,
    mainCols,
    mainRows,
    unitSize,
    encoderId,
    rollerEngraving,
    mainKeys,
    xClusterArms: hasProSidebar ? xClusterArms : [],
    allKeys: [...mainKeys, ...xKeys],
    customKeycodes,
    factoryL0Codes,
    keycapVisuals,
  };
}

export const MG_MODELS: Record<MgModelId, MgModelSpec> = {
  mg65: makeModel(
    'mg65',
    'MG65',
    'MG65',
    '65% 标准版 · 63 键精简配列',
    false,
    16,
    5,
    49,
    0,
    'MG-65',
    MG65_MAIN_KEYS,
    MG65_X_ARMS,
    MG65_CUSTOM_KEYCODES,
    MG65_FACTORY_L0,
    MG65_VISUALS,
  ),
  'mg65-pro': makeModel(
    'mg65-pro',
    'MG65',
    'MG65 Pro',
    '65% Pro · 67 键 + 滚轮与 X 键栏',
    true,
    16,
    5,
    48,
    0,
    'MG-65',
    MG65_MAIN_KEYS,
    MG65_X_ARMS,
    MG65_CUSTOM_KEYCODES,
    MG65_FACTORY_L0,
    MG65_VISUALS,
  ),
  mg75: makeModel(
    'mg75',
    'MG75',
    'MG75',
    '75% 标准版 · 80 键独立 F 区',
    false,
    16,
    6,
    47,
    0,
    'MG-75',
    MG75_MAIN_KEYS,
    MG75_X_ARMS,
    MG75_96_CUSTOM_KEYCODES,
    MG75_FACTORY_L0,
    MG75_VISUALS,
  ),
  'mg75-pro': makeModel(
    'mg75-pro',
    'MG75',
    'MG75 Pro',
    '75% Pro · 84 键 + 滚轮与 X 键栏',
    true,
    16,
    6,
    46,
    0,
    'MG-75',
    MG75_MAIN_KEYS,
    MG75_X_ARMS,
    MG75_96_CUSTOM_KEYCODES,
    MG75_FACTORY_L0,
    MG75_VISUALS,
  ),
  mg96: makeModel(
    'mg96',
    'MG96',
    'MG96',
    '96% 标准版 · 96 键含完整小键盘',
    false,
    19,
    6,
    42,
    1,
    'MG-96',
    MG96_MAIN_KEYS,
    MG96_X_ARMS,
    MG75_96_CUSTOM_KEYCODES,
    MG96_FACTORY_L0,
    MG96_VISUALS,
  ),
  'mg96-pro': makeModel(
    'mg96-pro',
    'MG96',
    'MG96 Pro',
    '96% Pro · 100 键 + 滚轮与 X 键栏',
    true,
    19,
    6,
    41,
    1,
    'MG-96',
    MG96_MAIN_KEYS,
    MG96_X_ARMS,
    MG75_96_CUSTOM_KEYCODES,
    MG96_FACTORY_L0,
    MG96_VISUALS,
  ),
};

export const MG_MODEL_LIST: MgModelSpec[] = [
  MG_MODELS['mg65-pro'],
  MG_MODELS.mg65,
  MG_MODELS['mg75-pro'],
  MG_MODELS.mg75,
  MG_MODELS['mg96-pro'],
  MG_MODELS.mg96,
];

export function getModelSpec(id?: MgModelId | null): MgModelSpec {
  if (id && id in MG_MODELS) return MG_MODELS[id];
  return MG_MODELS['mg65-pro'];
}

export function detectSeriesFromProductName(productName: string): MgSeries | null {
  const upper = productName.toUpperCase();
  if (upper.includes('MG96')) return 'MG96';
  if (upper.includes('MG75')) return 'MG75';
  if (upper.includes('MG65')) return 'MG65';
  return null;
}

export function pickModelForDetectedSeries(
  series: MgSeries,
  currentModelId: MgModelId,
): MgModelId {
  const current = getModelSpec(currentModelId);
  if (current.series === series) return current.id;
  const preferPro = current.hasProSidebar;
  if (series === 'MG96') return preferPro ? 'mg96-pro' : 'mg96';
  if (series === 'MG75') return preferPro ? 'mg75-pro' : 'mg75';
  return preferPro ? 'mg65-pro' : 'mg65';
}
