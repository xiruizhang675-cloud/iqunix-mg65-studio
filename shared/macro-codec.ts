import type { MacroAction, MacroSlot } from './types';

// QMK VIA v11 Send-String Control Codes
const SS_QMK_PREFIX = 0x01;
const SS_TAP_CODE = 0x01;
const SS_DOWN_CODE = 0x02;
const SS_UP_CODE = 0x03;
const SS_DELAY_CODE = 0x04;

export function decodeMacroBuffer(buffer: Uint8Array, macroCount: number): MacroSlot[] {
  const slots: MacroSlot[] = [];
  let offset = 0;

  for (let i = 0; i < macroCount; i++) {
    const actions: MacroAction[] = [];
    let textAcc = '';

    const flushText = () => {
      if (textAcc.length > 0) {
        actions.push({ type: 'text', text: textAcc });
        textAcc = '';
      }
    };

    while (offset < buffer.length) {
      const b = buffer[offset++];
      if (b === 0x00) break;

      if (b === SS_QMK_PREFIX && offset < buffer.length) {
        flushText();
        const op = buffer[offset++];
        if (op === SS_TAP_CODE && offset < buffer.length) {
          actions.push({ type: 'tap', keycode: buffer[offset++] });
        } else if (op === SS_DOWN_CODE && offset < buffer.length) {
          actions.push({ type: 'down', keycode: buffer[offset++] });
        } else if (op === SS_UP_CODE && offset < buffer.length) {
          actions.push({ type: 'up', keycode: buffer[offset++] });
        } else if (op === SS_DELAY_CODE && offset + 1 < buffer.length) {
          const b0 = buffer[offset++];
          const b1 = buffer[offset++];
          const ms = Math.max(0, (b0 - 1) + (b1 - 1) * 255);
          actions.push({ type: 'delay', ms });
        }
      } else if (b >= 0x20 && b <= 0x7e) {
        textAcc += String.fromCharCode(b);
      }
    }

    flushText();
    slots.push({ index: i, actions });
  }

  return slots;
}

export function encodeMacroBuffer(
  macros: MacroSlot[],
  macroCount: number,
  bufferSize: number,
): { bytes: Uint8Array; bytesUsed: number } {
  const out: number[] = [];

  for (let i = 0; i < macroCount; i++) {
    const slot = macros.find((m) => m.index === i);
    if (slot) {
      for (const act of slot.actions) {
        if (act.type === 'text') {
          for (let j = 0; j < act.text.length; j++) {
            const ch = act.text.charCodeAt(j);
            if (ch >= 0x20 && ch <= 0x7e) {
              out.push(ch);
            }
          }
        } else if (act.type === 'tap') {
          out.push(SS_QMK_PREFIX, SS_TAP_CODE, act.keycode & 0xff);
        } else if (act.type === 'down') {
          out.push(SS_QMK_PREFIX, SS_DOWN_CODE, act.keycode & 0xff);
        } else if (act.type === 'up') {
          out.push(SS_QMK_PREFIX, SS_UP_CODE, act.keycode & 0xff);
        } else if (act.type === 'delay') {
          const clamped = Math.max(1, Math.min(64000, Math.round(act.ms)));
          out.push(SS_QMK_PREFIX, SS_DELAY_CODE, (clamped % 255) + 1, Math.floor(clamped / 255) + 1);
        }
      }
    }
    out.push(0x00); // Macro terminator
  }

  if (out.length > bufferSize) {
    throw new Error(`宏总大小 (${out.length} 字节) 超出键盘 EEPROM 容量上限 (${bufferSize} 字节)`);
  }

  const bytes = new Uint8Array(bufferSize);
  bytes.set(out, 0);
  return { bytes, bytesUsed: out.length };
}

export function estimateMacroBytes(macros: MacroSlot[], macroCount: number): number {
  let total = 0;
  for (let i = 0; i < macroCount; i++) {
    const slot = macros.find((m) => m.index === i);
    if (slot) {
      for (const act of slot.actions) {
        if (act.type === 'text') {
          for (let j = 0; j < act.text.length; j++) {
            const ch = act.text.charCodeAt(j);
            if (ch >= 0x20 && ch <= 0x7e) total += 1;
          }
        } else if (act.type === 'delay') {
          total += 4;
        } else {
          total += 3;
        }
      }
    }
    total += 1; // terminator
  }
  return total;
}
