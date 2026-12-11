import type { MacroAction, MacroSlot } from './types';

// QMK VIA v11 Send-String Control Codes (matches the-via/app macro-api.v11.ts)
const SS_QMK_PREFIX = 0x01;
const SS_TAP_CODE = 0x01;
const SS_DOWN_CODE = 0x02;
const SS_UP_CODE = 0x03;
const SS_DELAY_CODE = 0x04;
const SS_DELAY_TERMINATOR = 0x7c; // '|'
const MACRO_TERMINATOR = 0x00;

export const MAX_VIA_V11_DELAY_MS = 9999;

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
      if (b === MACRO_TERMINATOR) break;

      if (b === SS_QMK_PREFIX && offset < buffer.length) {
        flushText();
        const op = buffer[offset++];
        if (op === SS_TAP_CODE && offset < buffer.length) {
          const kc = buffer[offset++];
          if (kc !== MACRO_TERMINATOR) {
            actions.push({ type: 'tap', keycode: kc });
          } else {
            offset--;
            break;
          }
        } else if (op === SS_DOWN_CODE && offset < buffer.length) {
          const kc = buffer[offset++];
          if (kc !== MACRO_TERMINATOR) {
            actions.push({ type: 'down', keycode: kc });
          } else {
            offset--;
            break;
          }
        } else if (op === SS_UP_CODE && offset < buffer.length) {
          const kc = buffer[offset++];
          if (kc !== MACRO_TERMINATOR) {
            actions.push({ type: 'up', keycode: kc });
          } else {
            offset--;
            break;
          }
        } else if (op === SS_DELAY_CODE) {
          let digits = '';
          while (offset < buffer.length) {
            const db = buffer[offset++];
            if (db === SS_DELAY_TERMINATOR) break;
            if (db === MACRO_TERMINATOR) {
              // Unterminated delay (e.g. legacy corrupted buffer): stop at slot terminator
              offset--;
              break;
            }
            if (db >= 0x30 && db <= 0x39) {
              digits += String.fromCharCode(db);
            }
          }
          const ms = parseInt(digits, 10);
          if (!Number.isNaN(ms) && ms > 0) {
            actions.push({ type: 'delay', ms });
          }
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
          const kc = act.keycode & 0xff;
          if (kc > 0) out.push(SS_QMK_PREFIX, SS_TAP_CODE, kc);
        } else if (act.type === 'down') {
          const kc = act.keycode & 0xff;
          if (kc > 0) out.push(SS_QMK_PREFIX, SS_DOWN_CODE, kc);
        } else if (act.type === 'up') {
          const kc = act.keycode & 0xff;
          if (kc > 0) out.push(SS_QMK_PREFIX, SS_UP_CODE, kc);
        } else if (act.type === 'delay') {
          const clamped = Math.max(1, Math.min(MAX_VIA_V11_DELAY_MS, Math.round(act.ms)));
          const delayStr = String(clamped);
          out.push(SS_QMK_PREFIX, SS_DELAY_CODE);
          for (let j = 0; j < delayStr.length; j++) {
            out.push(delayStr.charCodeAt(j));
          }
          out.push(SS_DELAY_TERMINATOR);
        }
      }
    }
    out.push(MACRO_TERMINATOR); // Macro slot terminator
  }

  if (out.length > bufferSize) {
    throw new Error(`宏总大小 (${out.length} 字节) 超出键盘 EEPROM 容量上限 (${bufferSize} 字节)`);
  }

  const bytes = new Uint8Array(out.length);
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
          const clamped = Math.max(1, Math.min(MAX_VIA_V11_DELAY_MS, Math.round(act.ms)));
          total += 2 + String(clamped).length + 1;
        } else if ((act.keycode & 0xff) > 0) {
          total += 3;
        }
      }
    }
    total += 1; // terminator
  }
  return total;
}
