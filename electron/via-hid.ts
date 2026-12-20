import HID from 'node-hid';
import {
  MG65_COLS,
  MG65_PID,
  MG65_ROWS,
  MG65_USAGE,
  MG65_USAGE_PAGE,
  MG65_VID,
} from '../shared/mg65-layout';
import { detectSeriesFromProductName } from '../shared/models';
import { decodeMacroBuffer, encodeMacroBuffer } from '../shared/macro-codec';
import type {
  DeviceStatus,
  EncoderMapping,
  KeyboardSnapshot,
  LightingState,
  MacroSlot,
} from '../shared/types';

// VIA v11 Command IDs
const CMD_GET_PROTOCOL_VERSION = 0x01;
const CMD_GET_KEYBOARD_VALUE = 0x02;
const CMD_SET_KEYCODE = 0x05;
const CMD_CUSTOM_SET_VALUE = 0x07;
const CMD_CUSTOM_GET_VALUE = 0x08;
const CMD_CUSTOM_SAVE = 0x09;
const CMD_MACRO_GET_COUNT = 0x0c;
const CMD_MACRO_GET_BUFFER_SIZE = 0x0d;
const CMD_MACRO_GET_BUFFER = 0x0e;
const CMD_MACRO_SET_BUFFER = 0x0f;
const CMD_MACRO_RESET = 0x10;
const CMD_GET_LAYER_COUNT = 0x11;
const CMD_KEYMAP_GET_BUFFER = 0x12;
const CMD_KEYMAP_SET_BUFFER = 0x13;
const CMD_GET_ENCODER = 0x14;
const CMD_SET_ENCODER = 0x15;

const RGB_CHANNEL = 3;
const PACKET_SIZE = 32;
const BUFFER_CHUNK = 28;

export class Mg65ViaClient {
  private device: HID.HID | null = null;
  private devicePath: string | null = null;
  private status: DeviceStatus = {
    connected: false,
    productName: 'IQUNIX MG65',
    manufacturer: 'IQUNIX',
    vid: MG65_VID,
    pid: MG65_PID,
    protocolVersion: 0,
  };
  private queue: Promise<unknown> = Promise.resolve();
  private cachedLayerCount = 4;
  private cachedMacroCount = 16;
  private cachedMacroBufSize = 512;
  private lastLighting: LightingState | null = null;

  private enqueue<T>(fn: () => Promise<T> | T): Promise<T> {
    const next = this.queue.then(fn, fn);
    this.queue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  public getStatus(): DeviceStatus {
    return { ...this.status };
  }

  public isConnected(): boolean {
    return this.device !== null && this.status.connected;
  }

  private findViaEndpoint(): HID.Device | undefined {
    const list = HID.devices(MG65_VID, MG65_PID);
    return list.find(
      (d) =>
        d.usagePage === MG65_USAGE_PAGE &&
        d.usage === MG65_USAGE &&
        typeof d.path === 'string' &&
        d.path.length > 0,
    );
  }

  public checkPresence(): boolean {
    const ep = this.findViaEndpoint();
    // If USB re-enumerated to a new device path (e.g. after sleep/reboot/replug),
    // close the stale handle so hotplug polling immediately opens a fresh one.
    if (this.device && ep && ep.path && this.devicePath && ep.path !== this.devicePath) {
      this.disconnect();
    }
    return Boolean(ep);
  }

  public disconnect(): void {
    if (this.device) {
      try {
        this.device.close();
      } catch {
        // ignore close errors
      }
      this.device = null;
    }
    this.devicePath = null;
    this.lastLighting = null;
    this.status = {
      ...this.status,
      connected: false,
    };
  }

  private drainStaleReports(dev: HID.HID): void {
    for (let i = 0; i < 8; i++) {
      try {
        const stale = dev.readTimeout(0);
        if (!stale || stale.length === 0) break;
      } catch {
        break;
      }
    }
  }

  private ensureOpen(): HID.HID {
    if (this.device) return this.device;
    const ep = this.findViaEndpoint();
    if (!ep || !ep.path) {
      this.status = {
        ...this.status,
        connected: false,
        error: '未检测到 MG65 有线 USB 接口，请确认键盘已通过数据线连接并切换至 USB 模式。',
      };
      throw new Error(this.status.error);
    }

    let dev: HID.HID;
    try {
      dev = new HID.HID(ep.path);
    } catch (err) {
      const msg =
        process.platform === 'darwin'
          ? '无法打开 MG65 USB 接口：请在 macOS「系统设置 → 隐私与安全性 → 输入监控」中允许 MG65 Studio 后重新打开。'
          : `无法打开 MG65 USB 接口：${err instanceof Error ? err.message : String(err)}`;
      this.status = { ...this.status, connected: false, error: msg };
      throw new Error(msg);
    }
    this.device = dev;
    this.devicePath = ep.path;
    this.drainStaleReports(dev);
    const productName = ep.product || 'IQUNIX MG Mechanical Keyboard';
    this.status = {
      connected: true,
      productName,
      manufacturer: ep.manufacturer || 'IQUNIX',
      vid: ep.vendorId,
      pid: ep.productId,
      protocolVersion: this.status.protocolVersion || 11,
      detectedSeries: detectSeriesFromProductName(productName),
      error: undefined,
    };
    return dev;
  }

  private sendReceiveAttempt(payload: number[]): number[] {
    const dev = this.ensureOpen();
    const out = new Array<number>(PACKET_SIZE + 1).fill(0);
    out[0] = 0x00; // Report ID 0
    for (let i = 0; i < Math.min(payload.length, PACKET_SIZE); i++) {
      out[i + 1] = payload[i] & 0xff;
    }
    const expectedCmd = (payload[0] ?? 0) & 0xff;

    dev.write(out);

    for (let attempt = 0; attempt < 4; attempt++) {
      const raw = dev.readTimeout(attempt === 0 ? 1200 : 250);
      if (!raw || raw.length === 0) {
        throw new Error('设备响应超时');
      }
      const reply =
        raw.length === PACKET_SIZE + 1 && raw[0] === 0x00
          ? raw.slice(1)
          : raw.slice(0, PACKET_SIZE);

      // Accept matching command echo or VIA id_unhandled (0xFF); skip any stale frame
      if (reply[0] === expectedCmd || reply[0] === 0xff) {
        return reply;
      }
    }

    throw new Error('设备回包错位，请重新连接键盘');
  }

  private sendReceiveSync(payload: number[]): number[] {
    const hadOpenHandle = this.device !== null;
    try {
      return this.sendReceiveAttempt(payload);
    } catch (firstErr) {
      this.disconnect();
      // If an existing HID handle went stale (e.g. after sleep/reboot/USB reset),
      // reopen once and retry transparently before surfacing an error.
      if (hadOpenHandle && this.findViaEndpoint()) {
        try {
          return this.sendReceiveAttempt(payload);
        } catch (retryErr) {
          this.disconnect();
          throw retryErr;
        }
      }
      throw firstErr;
    }
  }

  private readBufferSync(cmd: number, totalBytes: number): Uint8Array {
    const result = new Uint8Array(totalBytes);
    for (let offset = 0; offset < totalBytes; offset += BUFFER_CHUNK) {
      const size = Math.min(BUFFER_CHUNK, totalBytes - offset);
      const reply = this.sendReceiveSync([
        cmd,
        (offset >> 8) & 0xff,
        offset & 0xff,
        size,
      ]);
      for (let i = 0; i < size; i++) {
        result[offset + i] = reply[4 + i] ?? 0;
      }
    }
    return result;
  }

  private writeBufferSync(cmd: number, data: Uint8Array): void {
    for (let offset = 0; offset < data.length; offset += BUFFER_CHUNK) {
      const size = Math.min(BUFFER_CHUNK, data.length - offset);
      const pkt = [cmd, (offset >> 8) & 0xff, offset & 0xff, size];
      for (let i = 0; i < size; i++) {
        pkt.push(data[offset + i]);
      }
      this.sendReceiveSync(pkt);
    }
  }

  /**
   * Matches official the-via/app keyboard-api.ts setMacroBytes():
   * 1. Reset macro buffer (0x10)
   * 2. Write 0xFF sentinel to last byte (write-in-progress)
   * 3. Write only active macro bytes in 28-byte chunks (0x0F)
   * 4. Clear last byte back to 0x00 (write complete)
   */
  private writeMacroBufferSync(data: Uint8Array, bufferSize: number): void {
    const lastOffset = Math.max(0, bufferSize - 1);
    const lastHi = (lastOffset >> 8) & 0xff;
    const lastLo = lastOffset & 0xff;

    this.sendReceiveSync([CMD_MACRO_RESET]);
    try {
      this.sendReceiveSync([CMD_MACRO_SET_BUFFER, lastHi, lastLo, 1, 0xff]);
      this.writeBufferSync(CMD_MACRO_SET_BUFFER, data);
    } finally {
      if (this.isConnected()) {
        try {
          this.sendReceiveSync([CMD_MACRO_SET_BUFFER, lastHi, lastLo, 1, 0x00]);
        } catch {
          // Preserve original write error if sentinel cleanup fails
        }
      }
    }
  }

  public async connectAndRead(): Promise<KeyboardSnapshot> {
    return this.enqueue(() => {
      this.ensureOpen();

      // 1. Protocol version
      const protoReply = this.sendReceiveSync([CMD_GET_PROTOCOL_VERSION]);
      const protocolVersion = ((protoReply[1] ?? 0) << 8) | (protoReply[2] ?? 0);
      this.status.protocolVersion = protocolVersion;

      // 2. Layer count
      const layerReply = this.sendReceiveSync([CMD_GET_LAYER_COUNT]);
      const layers = Math.max(1, Math.min(8, layerReply[1] || 4));
      this.cachedLayerCount = layers;

      // 3. Full keymap buffer via 0x12 (verified working on MG65 firmware!)
      const totalKeymapBytes = layers * MG65_ROWS * MG65_COLS * 2;
      const kmBuf = this.readBufferSync(CMD_KEYMAP_GET_BUFFER, totalKeymapBytes);
      const keymaps: number[][][] = [];
      for (let l = 0; l < layers; l++) {
        const layerGrid: number[][] = [];
        for (let r = 0; r < MG65_ROWS; r++) {
          const rowArr: number[] = [];
          for (let c = 0; c < MG65_COLS; c++) {
            const idx = ((l * MG65_ROWS + r) * MG65_COLS + c) * 2;
            rowArr.push((kmBuf[idx] << 8) | kmBuf[idx + 1]);
          }
          layerGrid.push(rowArr);
        }
        keymaps.push(layerGrid);
      }

      // 4. Encoders: read both e0 (MG65/MG75) and e1 (MG96) across all layers
      const encodersById: Record<number, EncoderMapping[]> = { 0: [], 1: [] };
      for (const encId of [0, 1]) {
        for (let l = 0; l < layers; l++) {
          const ccwReply = this.sendReceiveSync([CMD_GET_ENCODER, l, encId, 0]);
          const cwReply = this.sendReceiveSync([CMD_GET_ENCODER, l, encId, 1]);
          encodersById[encId].push({
            ccw: ((ccwReply[4] ?? 0) << 8) | (ccwReply[5] ?? 0),
            cw: ((cwReply[4] ?? 0) << 8) | (cwReply[5] ?? 0),
          });
        }
      }
      const primaryEncoderId = this.status.detectedSeries === 'MG96' ? 1 : 0;
      const encoders = encodersById[primaryEncoderId];

      // 5. RGB Channel 3 (brightness, effect, speed, color[hue, sat])
      const bReply = this.sendReceiveSync([CMD_CUSTOM_GET_VALUE, RGB_CHANNEL, 1]);
      const eReply = this.sendReceiveSync([CMD_CUSTOM_GET_VALUE, RGB_CHANNEL, 2]);
      const sReply = this.sendReceiveSync([CMD_CUSTOM_GET_VALUE, RGB_CHANNEL, 3]);
      const cReply = this.sendReceiveSync([CMD_CUSTOM_GET_VALUE, RGB_CHANNEL, 4]);
      const lighting: LightingState = {
        brightness: bReply[3] ?? 5,
        effect: eReply[3] ?? 1,
        speed: sReply[3] ?? 2,
        hue: cReply[3] ?? 0,
        saturation: cReply[4] ?? 255,
      };
      this.lastLighting = { ...lighting };

      // 6. Macros
      const mcReply = this.sendReceiveSync([CMD_MACRO_GET_COUNT]);
      const macroCount = mcReply[1] || 16;
      const msReply = this.sendReceiveSync([CMD_MACRO_GET_BUFFER_SIZE]);
      const macroBufferSize = ((msReply[1] ?? 0) << 8) | (msReply[2] ?? 0) || 512;
      this.cachedMacroCount = macroCount;
      this.cachedMacroBufSize = macroBufferSize;

      const macroBuf = this.readBufferSync(CMD_MACRO_GET_BUFFER, macroBufferSize);
      const macros = decodeMacroBuffer(macroBuf, macroCount);

      return {
        protocolVersion,
        layers,
        rows: MG65_ROWS,
        cols: MG65_COLS,
        keymaps,
        encoders,
        encodersById,
        lighting,
        macroCount,
        macroBufferSize,
        macros,
      };
    });
  }

  public async setKeycode(layer: number, row: number, col: number, keycode: number): Promise<void> {
    return this.enqueue(() => {
      const hi = (keycode >> 8) & 0xff;
      const lo = keycode & 0xff;
      // Primary: standard VIA single keycode write
      this.sendReceiveSync([CMD_SET_KEYCODE, layer, row, col, hi, lo]);

      // Verify via 0x12 buffer read; fallback to 0x13 2-byte buffer write if firmware ignores 0x05
      const offset = ((layer * MG65_ROWS + row) * MG65_COLS + col) * 2;
      const check = this.sendReceiveSync([
        CMD_KEYMAP_GET_BUFFER,
        (offset >> 8) & 0xff,
        offset & 0xff,
        2,
      ]);
      const readBack = ((check[4] ?? 0) << 8) | (check[5] ?? 0);
      if (readBack !== (keycode & 0xffff)) {
        this.sendReceiveSync([
          CMD_KEYMAP_SET_BUFFER,
          (offset >> 8) & 0xff,
          offset & 0xff,
          2,
          hi,
          lo,
        ]);
      }
    });
  }

  public async setEncoder(
    layer: number,
    encoderId: number,
    clockwise: boolean,
    keycode: number,
  ): Promise<void> {
    return this.enqueue(() => {
      this.sendReceiveSync([
        CMD_SET_ENCODER,
        layer,
        encoderId,
        clockwise ? 1 : 0,
        (keycode >> 8) & 0xff,
        keycode & 0xff,
      ]);
    });
  }

  public async setLighting(lighting: LightingState, save = true): Promise<void> {
    return this.enqueue(() => {
      const next: LightingState = {
        brightness: Math.max(0, Math.min(9, Math.round(lighting.brightness))),
        effect: Math.max(0, Math.min(18, Math.round(lighting.effect))),
        speed: Math.max(0, Math.min(4, Math.round(lighting.speed))),
        hue: Math.max(0, Math.min(255, Math.round(lighting.hue))),
        saturation: Math.max(0, Math.min(255, Math.round(lighting.saturation))),
      };

      const prev = this.lastLighting;
      const onlyBrightness =
        prev !== null &&
        prev.effect === next.effect &&
        prev.speed === next.speed &&
        prev.brightness !== next.brightness;
      const onlySpeed =
        prev !== null &&
        prev.effect === next.effect &&
        prev.brightness === next.brightness &&
        prev.speed !== next.speed;

      // Never write channel 3 value 4 (color/saturation): MG firmware shares
      // saturation globally across all 18 effects and ignores VIA hue, which
      // bleaches rainbow modes and conflicts with onboard Fn + Right Shift.
      if (onlyBrightness) {
        this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 1, next.brightness]);
      } else if (onlySpeed) {
        this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 3, next.speed]);
      } else {
        this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 2, next.effect]);
        if (next.effect !== 0) {
          this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 1, next.brightness]);
          this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 3, next.speed]);
        }
      }

      if (save) {
        this.sendReceiveSync([CMD_CUSTOM_SAVE, RGB_CHANNEL]);
      }
      this.lastLighting = next;
    });
  }

  public async setMacros(macros: MacroSlot[]): Promise<{ bytesUsed: number; bufferSize: number }> {
    return this.enqueue(() => {
      const { bytes, bytesUsed } = encodeMacroBuffer(
        macros,
        this.cachedMacroCount,
        this.cachedMacroBufSize,
      );
      this.writeMacroBufferSync(bytes, this.cachedMacroBufSize);
      return { bytesUsed, bufferSize: this.cachedMacroBufSize };
    });
  }

  public async applyFullState(
    payload: {
      keymaps?: number[][][];
      encoders?: EncoderMapping[];
      encoderId?: number;
      lighting?: LightingState;
      macros?: MacroSlot[];
    },
  ): Promise<void> {
    return this.enqueue(() => {
      if (payload.keymaps && payload.keymaps.length > 0) {
        const layers = Math.min(this.cachedLayerCount, payload.keymaps.length);
        const total = layers * MG65_ROWS * MG65_COLS * 2;
        const buf = new Uint8Array(total);
        for (let l = 0; l < layers; l++) {
          for (let r = 0; r < MG65_ROWS; r++) {
            for (let c = 0; c < MG65_COLS; c++) {
              const kc = payload.keymaps[l]?.[r]?.[c] ?? 0;
              const idx = ((l * MG65_ROWS + r) * MG65_COLS + c) * 2;
              buf[idx] = (kc >> 8) & 0xff;
              buf[idx + 1] = kc & 0xff;
            }
          }
        }
        this.writeBufferSync(CMD_KEYMAP_SET_BUFFER, buf);
      }

      if (payload.encoders && payload.encoders.length > 0) {
        const encId = payload.encoderId ?? 0;
        const layers = Math.min(this.cachedLayerCount, payload.encoders.length);
        for (let l = 0; l < layers; l++) {
          const enc = payload.encoders[l];
          this.sendReceiveSync([
            CMD_SET_ENCODER,
            l,
            encId,
            0,
            (enc.ccw >> 8) & 0xff,
            enc.ccw & 0xff,
          ]);
          this.sendReceiveSync([
            CMD_SET_ENCODER,
            l,
            encId,
            1,
            (enc.cw >> 8) & 0xff,
            enc.cw & 0xff,
          ]);
        }
      }

      if (payload.lighting) {
        const { brightness, effect, speed, hue, saturation } = payload.lighting;
        this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 2, effect]);
        this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 1, brightness]);
        this.sendReceiveSync([CMD_CUSTOM_SET_VALUE, RGB_CHANNEL, 3, speed]);
        this.sendReceiveSync([CMD_CUSTOM_SAVE, RGB_CHANNEL]);
        this.lastLighting = { brightness, effect, speed, hue, saturation };
      }

      if (payload.macros) {
        const { bytes } = encodeMacroBuffer(
          payload.macros,
          this.cachedMacroCount,
          this.cachedMacroBufSize,
        );
        this.writeMacroBufferSync(bytes, this.cachedMacroBufSize);
      }
    });
  }

  public async readMatrixState(): Promise<boolean[][]> {
    return this.enqueue(() => {
      const reply = this.sendReceiveSync([CMD_GET_KEYBOARD_VALUE, 0x03]);
      const matrix: boolean[][] = [];
      for (let r = 0; r < MG65_ROWS; r++) {
        const rowBits = ((reply[2 + r * 2] ?? 0) << 8) | (reply[3 + r * 2] ?? 0);
        const rowState: boolean[] = [];
        for (let c = 0; c < MG65_COLS; c++) {
          rowState.push(((rowBits >> c) & 1) === 1);
        }
        matrix.push(rowState);
      }
      return matrix;
    });
  }
}
