import type { CustomKeycodeDef, LightingEffectOption, PhysicalEncoder, PhysicalKey } from './types';

export const MG65_VID = 0x320f;
export const MG65_PID = 0x5055;
export const MG65_USAGE_PAGE = 0xff60;
export const MG65_USAGE = 0x0061;
export const MG65_ROWS = 8;
export const MG65_COLS = 16;

export const MG65_LAYER_NAMES = [
  { index: 0, name: 'Layer 0', label: 'Win 主层', desc: 'Windows 默认基础键位层' },
  { index: 1, name: 'Layer 1', label: 'Fn 功能层', desc: '按住 Fn 触发的扩展功能与快捷键' },
  { index: 2, name: 'Layer 2', label: '自定义层 A', desc: '可配置为 Mac 模式或游戏专用层' },
  { index: 3, name: 'Layer 3', label: '自定义层 B', desc: '可配置为剪辑/编程专用扩展层' },
];

export const MG65_ENCODER: PhysicalEncoder = {
  id: 0,
  label: '音量旋钮',
  x: 16.25,
  y: 0.25,
  w: 2.0,
  h: 1.25,
};

/**
 * 1:1 physical geometry parsed directly from 键盘设计文件/MG65-USB驱动.json
 * Total canvas width: 18.25u, height: 5u
 */
export const MG65_KEYS: PhysicalKey[] = [
  // Row 0 (y = 0)
  { id: '6,14', row: 6, col: 14, x: 0, y: 0, w: 1, h: 1, zone: 'accent', defaultHint: 'ESC' },
  { id: '1,1', row: 1, col: 1, x: 1, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '1' },
  { id: '1,2', row: 1, col: 2, x: 2, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '2' },
  { id: '1,3', row: 1, col: 3, x: 3, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '3' },
  { id: '1,4', row: 1, col: 4, x: 4, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '4' },
  { id: '1,5', row: 1, col: 5, x: 5, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '5' },
  { id: '1,6', row: 1, col: 6, x: 6, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '6' },
  { id: '1,7', row: 1, col: 7, x: 7, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '7' },
  { id: '1,8', row: 1, col: 8, x: 8, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '8' },
  { id: '1,9', row: 1, col: 9, x: 9, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '9' },
  { id: '1,10', row: 1, col: 10, x: 10, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '0' },
  { id: '1,11', row: 1, col: 11, x: 11, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '-' },
  { id: '1,12', row: 1, col: 12, x: 12, y: 0, w: 1, h: 1, zone: 'alpha', defaultHint: '=' },
  { id: '1,13', row: 1, col: 13, x: 13, y: 0, w: 2, h: 1, zone: 'mod', defaultHint: 'BKSP' },
  { id: '1,14', row: 1, col: 14, x: 15, y: 0, w: 1, h: 1, zone: 'mod', defaultHint: 'DEL' },

  // Row 1 (y = 1)
  { id: '2,0', row: 2, col: 0, x: 0, y: 1, w: 1.5, h: 1, zone: 'mod', defaultHint: 'TAB' },
  { id: '2,1', row: 2, col: 1, x: 1.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'Q' },
  { id: '2,2', row: 2, col: 2, x: 2.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'W' },
  { id: '2,3', row: 2, col: 3, x: 3.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'E' },
  { id: '2,4', row: 2, col: 4, x: 4.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'R' },
  { id: '2,5', row: 2, col: 5, x: 5.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'T' },
  { id: '2,6', row: 2, col: 6, x: 6.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'Y' },
  { id: '2,7', row: 2, col: 7, x: 7.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'U' },
  { id: '2,8', row: 2, col: 8, x: 8.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'I' },
  { id: '2,9', row: 2, col: 9, x: 9.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'O' },
  { id: '2,10', row: 2, col: 10, x: 10.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: 'P' },
  { id: '2,11', row: 2, col: 11, x: 11.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: '[' },
  { id: '2,12', row: 2, col: 12, x: 12.5, y: 1, w: 1, h: 1, zone: 'alpha', defaultHint: ']' },
  { id: '2,13', row: 2, col: 13, x: 13.5, y: 1, w: 1.5, h: 1, zone: 'mod', defaultHint: '\\' },
  { id: '1,15', row: 1, col: 15, x: 15, y: 1, w: 1, h: 1, zone: 'mod', defaultHint: 'INS' },

  // Row 2 (y = 2)
  { id: '3,0', row: 3, col: 0, x: 0, y: 2, w: 1.75, h: 1, zone: 'mod', defaultHint: 'CAPS' },
  { id: '3,1', row: 3, col: 1, x: 1.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'A' },
  { id: '3,2', row: 3, col: 2, x: 2.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'S' },
  { id: '3,3', row: 3, col: 3, x: 3.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'D' },
  { id: '3,4', row: 3, col: 4, x: 4.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'F' },
  { id: '3,5', row: 3, col: 5, x: 5.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'G' },
  { id: '3,6', row: 3, col: 6, x: 6.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'H' },
  { id: '3,7', row: 3, col: 7, x: 7.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'J' },
  { id: '3,8', row: 3, col: 8, x: 8.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'K' },
  { id: '3,9', row: 3, col: 9, x: 9.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: 'L' },
  { id: '3,10', row: 3, col: 10, x: 10.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: ';' },
  { id: '3,11', row: 3, col: 11, x: 11.75, y: 2, w: 1, h: 1, zone: 'alpha', defaultHint: "'" },
  { id: '3,13', row: 3, col: 13, x: 12.75, y: 2, w: 2.25, h: 1, zone: 'accent', defaultHint: 'ENTER' },
  { id: '3,14', row: 3, col: 14, x: 15, y: 2, w: 1, h: 1, zone: 'mod', defaultHint: 'HOME' },
  { id: '0,14', row: 0, col: 14, x: 16.25, y: 2, w: 1, h: 1, zone: 'media', defaultHint: 'PREV' },
  { id: '0,13', row: 0, col: 13, x: 17.25, y: 2, w: 1, h: 1, zone: 'media', defaultHint: 'NEXT' },

  // Row 3 (y = 3)
  { id: '4,0', row: 4, col: 0, x: 0, y: 3, w: 2.25, h: 1, zone: 'mod', defaultHint: 'SHIFT' },
  { id: '4,2', row: 4, col: 2, x: 2.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'Z' },
  { id: '4,3', row: 4, col: 3, x: 3.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'X' },
  { id: '4,4', row: 4, col: 4, x: 4.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'C' },
  { id: '4,5', row: 4, col: 5, x: 5.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'V' },
  { id: '4,6', row: 4, col: 6, x: 6.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'B' },
  { id: '4,7', row: 4, col: 7, x: 7.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'N' },
  { id: '4,8', row: 4, col: 8, x: 8.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: 'M' },
  { id: '4,9', row: 4, col: 9, x: 9.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: ',' },
  { id: '4,10', row: 4, col: 10, x: 10.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: '.' },
  { id: '4,11', row: 4, col: 11, x: 11.25, y: 3, w: 1, h: 1, zone: 'alpha', defaultHint: '/' },
  { id: '4,13', row: 4, col: 13, x: 12.25, y: 3, w: 1.75, h: 1, zone: 'mod', defaultHint: 'RSHFT' },
  { id: '4,14', row: 4, col: 14, x: 14, y: 3, w: 1, h: 1, zone: 'mod', defaultHint: '↑' },
  { id: '3,15', row: 3, col: 15, x: 15, y: 3, w: 1, h: 1, zone: 'mod', defaultHint: 'END' },
  { id: '0,11', row: 0, col: 11, x: 16.25, y: 3, w: 1, h: 1, zone: 'media', defaultHint: 'PLAY' },
  { id: '0,12', row: 0, col: 12, x: 17.25, y: 3, w: 1, h: 1, zone: 'media', defaultHint: 'MUTE' },

  // Row 4 (y = 4)
  { id: '5,0', row: 5, col: 0, x: 0, y: 4, w: 1.25, h: 1, zone: 'mod', defaultHint: 'CTRL' },
  { id: '5,1', row: 5, col: 1, x: 1.25, y: 4, w: 1.25, h: 1, zone: 'mod', defaultHint: 'WIN' },
  { id: '5,2', row: 5, col: 2, x: 2.5, y: 4, w: 1.25, h: 1, zone: 'mod', defaultHint: 'ALT' },
  { id: '5,5', row: 5, col: 5, x: 3.75, y: 4, w: 6.25, h: 1, zone: 'alpha', defaultHint: 'SPACE' },
  { id: '5,9', row: 5, col: 9, x: 10, y: 4, w: 1, h: 1, zone: 'mod', defaultHint: 'RALT' },
  { id: '7,14', row: 7, col: 14, x: 11, y: 4, w: 1, h: 1, zone: 'accent', defaultHint: 'FN' },
  { id: '5,12', row: 5, col: 12, x: 12, y: 4, w: 1, h: 1, zone: 'mod', defaultHint: 'RCTRL' },
  { id: '5,13', row: 5, col: 13, x: 13, y: 4, w: 1, h: 1, zone: 'mod', defaultHint: '←' },
  { id: '5,14', row: 5, col: 14, x: 14, y: 4, w: 1, h: 1, zone: 'mod', defaultHint: '↓' },
  { id: '5,15', row: 5, col: 15, x: 15, y: 4, w: 1, h: 1, zone: 'mod', defaultHint: '→' },
];

export const MG65_CUSTOM_KEYCODES: CustomKeycodeDef[] = [
  { index: 0, code: 0x7f00, rawName: '2.4G MODE', shortName: '2.4G MODE', zhName: '2.4G 无线模式', zhShort: '2.4G', description: '切换键盘输出至 2.4GHz 接收器连接' },
  { index: 1, code: 0x7f01, rawName: 'Bluetooth 1', shortName: 'BT 1', zhName: '蓝牙设备 1', zhShort: '蓝牙1', description: '切换或配对蓝牙通道 1' },
  { index: 2, code: 0x7f02, rawName: 'Bluetooth 2', shortName: 'BT 2', zhName: '蓝牙设备 2', zhShort: '蓝牙2', description: '切换或配对蓝牙通道 2' },
  { index: 3, code: 0x7f03, rawName: 'Bluetooth 3', shortName: 'BT 3', zhName: '蓝牙设备 3', zhShort: '蓝牙3', description: '切换或配对蓝牙通道 3' },
  { index: 4, code: 0x7f04, rawName: 'USB MODE', shortName: 'USB_MODE', zhName: 'USB 有线模式', zhShort: 'USB', description: '切换键盘至 USB 有线直连模式' },
  { index: 5, code: 0x7f05, rawName: 'LOCK WIN KEY', shortName: 'WINLOCK', zhName: '锁定 Win 键', zhShort: '锁Win', description: '游戏时防止误触 Windows 徽标键' },
  { index: 6, code: 0x7f06, rawName: 'MAC WIN CHANGE', shortName: 'WINMAC', zhName: 'Win / Mac 切换', zhShort: 'Win/Mac', description: '在 Windows 与 macOS 键位布局之间切换' },
  { index: 7, code: 0x7f07, rawName: 'KEY MAC WIN CHANGE', shortName: 'KEY_CHANGE', zhName: 'F1–F12 功能切换', zhShort: 'F区切换', description: '切换数字区与 F1–F12 / 多媒体触发逻辑' },
  { index: 8, code: 0x7f08, rawName: 'KEY SCAN DELAY', shortName: 'KSDELAY', zhName: '按键扫描延迟', zhShort: '扫描延迟', description: '切换键盘去抖/低延迟扫描模式' },
  { index: 9, code: 0x7f09, rawName: 'BATTERY STATUS', shortName: 'BATTST', zhName: '电量灯效查询', zhShort: '查电量', description: '通过数字区背光显示当前剩余电量' },
  { index: 10, code: 0x7f0a, rawName: 'KEYBOARD SLLEP', shortName: 'KB_SLEEP', zhName: '键盘休眠控制', zhShort: '休眠', description: '切换无线模式下的自动休眠策略' },
  { index: 11, code: 0x7f0b, rawName: 'LED LOGO MODE', shortName: 'LOMODE', zhName: 'Logo 灯效模式', zhShort: 'Logo灯效', description: '切换键盘 Logo 指示灯动画模式' },
  { index: 12, code: 0x7f0c, rawName: 'LED LOGO COLOUR', shortName: 'LOCOLOUR', zhName: 'Logo 灯颜色', zhShort: 'Logo换色', description: '切换键盘 Logo 指示灯颜色' },
];

export const MG65_LIGHTING_EFFECTS: LightingEffectOption[] = [
  { id: 0, rawName: 'OFF_MODE', zhName: '关闭背光', desc: '完全关闭所有按键 RGB 背光', supportsColor: false, supportsSpeed: false },
  { id: 17, rawName: 'SOLID_COLOR', zhName: '纯色常亮', desc: '稳定统一的静态单色背光', supportsColor: false, supportsSpeed: false },
  { id: 1, rawName: 'WAVE_MODE', zhName: '彩虹波浪', desc: '柔和流光横向扫过整块键盘', supportsColor: false, supportsSpeed: true },
  { id: 2, rawName: 'COLOUR_CLOUD_MODE', zhName: '七彩流云', desc: '云雾般缓慢变幻的渐变光带', supportsColor: false, supportsSpeed: true },
  { id: 3, rawName: 'VORTEX_MODE', zhName: '炫彩漩涡', desc: '围绕键盘中心旋转扩散的光环', supportsColor: false, supportsSpeed: true },
  { id: 4, rawName: 'MIX_COLOUR_MODE', zhName: '混彩渐变', desc: '整盘同步平滑过渡全色谱色彩', supportsColor: false, supportsSpeed: true },
  { id: 5, rawName: 'BREATHE_MODE', zhName: '律动呼吸', desc: '柔和明暗循环呼吸灯效', supportsColor: false, supportsSpeed: true },
  { id: 6, rawName: 'RADIAL_SPREAD', zhName: '圆形扩散渐变', desc: '由键盘中心向外扩散的圆形渐变光环', supportsColor: false, supportsSpeed: true },
  { id: 7, rawName: 'SLOWLY_OFF_MODE', zhName: '踏雪无痕', desc: '按下点亮后缓缓淡出熄灭', supportsColor: false, supportsSpeed: true },
  { id: 8, rawName: 'STONE_MODE', zhName: '一石激浪', desc: '敲击处向四周荡漾光波涟漪', supportsColor: false, supportsSpeed: true },
  { id: 9, rawName: 'LASER_MODE', zhName: '激光射线', desc: '按键触发整行横向光束飞驰', supportsColor: false, supportsSpeed: true },
  { id: 10, rawName: 'STARRY_MODE', zhName: '繁星点点', desc: '随机按键如夜空星辰闪烁明灭', supportsColor: false, supportsSpeed: true },
  { id: 11, rawName: 'FLOWERS_OPEN_MODE', zhName: '花开富贵', desc: '多色块如繁花般交替绽放', supportsColor: false, supportsSpeed: true },
  { id: 12, rawName: 'TRAVERSE_MODE', zhName: '川流不息', desc: '光点沿键位矩阵逐行穿梭', supportsColor: false, supportsSpeed: true },
  { id: 13, rawName: 'WAVE_BAR_MODE', zhName: '波浪光柱', desc: '对称起伏的律动波纹灯柱', supportsColor: false, supportsSpeed: true },
  { id: 14, rawName: 'METEOR_MODE', zhName: '流星拖尾', desc: '高光流星划过并留下渐隐尾迹', supportsColor: false, supportsSpeed: true },
  { id: 15, rawName: 'RAIN_MODE', zhName: '彩雨滴落', desc: '如雨滴般随机亮起并滑落', supportsColor: false, supportsSpeed: true },
  { id: 16, rawName: 'SCAN_MODE', zhName: '雷达扫描', desc: '光带往复扫描全盘按键', supportsColor: false, supportsSpeed: true },
  { id: 18, rawName: 'CENTER_SPREAD_MODE', zhName: '中心扩散', desc: '色彩自键盘中央向外持续扩散', supportsColor: false, supportsSpeed: true },
];
