import { describe, expect, it, vi } from 'vitest';
import {
  NEUTRAL_RUMBLE_MOTOR,
  NINTENDO_VENDOR_ID,
  SWITCH_ACCEL_G_PER_LSB,
  SWITCH_GYRO_DPS_PER_LSB,
  SWITCH_PRODUCT_IDS,
  SWITCH_REPORT_IDS,
  SWITCH_RUMBLE_PRESETS,
  SWITCH_SUBCOMMANDS,
  SwitchControllerManager,
  applyGyroCalibration,
  applyStickCalibration,
  buildEnableImuCommand,
  buildEnableVibrationCommand,
  buildRumbleReport,
  buildSetInputReportModeCommand,
  buildSetPlayerLightsCommand,
  createDefaultCalibrationConfig,
  createEmptyControllerState,
  createEmptyRawDeviceState,
  encodeHdRumble,
  mapDualToCanonical,
  mapProToCanonical,
  mapSingleLeftToCanonical,
  mapSingleRightToCanonical,
  mapVerticalLeftToCanonical,
  mapVerticalRightToCanonical,
  parseCalibrationConfig,
  parseInputReport30,
  playerSlotToLedMask,
  resolveCalibrationProfile,
  serializeCalibrationConfig,
  type GamepadLike,
  type HidConnectionEventLike,
  type HidDeviceLike,
  type HidInputReportEventLike,
  type HidLike,
  type StickCalibration,
  type SwitchCalibrationProfile,
} from '../src/input';

/** Packs two 12-bit unsigned stick values (0..4095) into the 3-byte Switch HID format. */
function pack12BitStick(x: number, y: number): [number, number, number] {
  const cx = Math.max(0, Math.min(4095, Math.round(x)));
  const cy = Math.max(0, Math.min(4095, Math.round(y)));
  return [
    cx & 0xff,
    ((cx >> 8) & 0x0f) | ((cy & 0x0f) << 4),
    (cy >> 4) & 0xff,
  ];
}

/** Creates a 0x30 Standard Full Mode payload DataView (excludes reportId byte, matching WebHID). */
function makeReport30(opts: {
  timer?: number;
  battery?: number;
  rightButtons?: number;
  sharedButtons?: number;
  leftButtons?: number;
  leftStick?: [number, number];
  rightStick?: [number, number];
  imuSamples?: Array<[number, number, number, number, number, number]>;
} = {}): DataView {
  const bytes = new Uint8Array(opts.imuSamples ? 48 : 12);
  const view = new DataView(bytes.buffer);
  bytes[0] = opts.timer ?? 0x01;
  bytes[1] = opts.battery ?? 0x80; // Full battery
  bytes[2] = opts.rightButtons ?? 0x00;
  bytes[3] = opts.sharedButtons ?? 0x00;
  bytes[4] = opts.leftButtons ?? 0x00;

  const [l0, l1, l2] = pack12BitStick(opts.leftStick?.[0] ?? 2048, opts.leftStick?.[1] ?? 2048);
  bytes[5] = l0;
  bytes[6] = l1;
  bytes[7] = l2;

  const [r0, r1, r2] = pack12BitStick(opts.rightStick?.[0] ?? 2048, opts.rightStick?.[1] ?? 2048);
  bytes[8] = r0;
  bytes[9] = r1;
  bytes[10] = r2;

  if (opts.imuSamples) {
    for (let s = 0; s < Math.min(3, opts.imuSamples.length); s++) {
      const base = 12 + s * 12;
      const [ax, ay, az, gx, gy, gz] = opts.imuSamples[s];
      view.setInt16(base, ax, true);
      view.setInt16(base + 2, ay, true);
      view.setInt16(base + 4, az, true);
      view.setInt16(base + 6, gx, true);
      view.setInt16(base + 8, gy, true);
      view.setInt16(base + 10, gz, true);
    }
  }

  return view;
}

/** Parses a space-separated hex string into a DataView. */
function hexToDataView(hex: string): DataView {
  const parts = hex.trim().split(/\s+/);
  const bytes = new Uint8Array(parts.length);
  for (let i = 0; i < parts.length; i++) {
    bytes[i] = parseInt(parts[i], 16);
  }
  return new DataView(bytes.buffer);
}

class MockHidDevice implements HidDeviceLike {
  public readonly vendorId = NINTENDO_VENDOR_ID;
  public readonly productId: number;
  public readonly productName: string;
  public opened = false;
  public sentReports: Array<{ reportId: number; data: Uint8Array }> = [];
  private listeners = new Set<(event: HidInputReportEventLike) => void>();

  constructor(productId: number, productName: string) {
    this.productId = productId;
    this.productName = productName;
  }

  public async open(): Promise<void> {
    this.opened = true;
  }

  public async close(): Promise<void> {
    this.opened = false;
  }

  public async sendReport(reportId: number, data: BufferSource): Promise<void> {
    const view = ArrayBuffer.isView(data)
      ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
      : new Uint8Array(data);
    this.sentReports.push({ reportId, data: new Uint8Array(view) });
  }

  public addEventListener(type: 'inputreport', listener: (event: HidInputReportEventLike) => void): void {
    if (type === 'inputreport') this.listeners.add(listener);
  }

  public removeEventListener(type: 'inputreport', listener: (event: HidInputReportEventLike) => void): void {
    if (type === 'inputreport') this.listeners.delete(listener);
  }

  public emitInputReport(reportId: number, data: DataView, timeStamp = 100): void {
    const event: HidInputReportEventLike = { device: this, reportId, data, timeStamp };
    for (const listener of [...this.listeners]) {
      listener(event);
    }
  }

  public get listenerCount(): number {
    return this.listeners.size;
  }
}

class MockHid implements HidLike {
  public authorizedDevices: HidDeviceLike[] = [];
  public pickerDevices: HidDeviceLike[] = [];
  private connectListeners = new Set<(event: HidConnectionEventLike) => void>();
  private disconnectListeners = new Set<(event: HidConnectionEventLike) => void>();

  public async getDevices(): Promise<HidDeviceLike[]> {
    return [...this.authorizedDevices];
  }

  public async requestDevice(): Promise<HidDeviceLike[]> {
    return [...this.pickerDevices];
  }

  public addEventListener(type: 'connect' | 'disconnect', listener: (event: HidConnectionEventLike) => void): void {
    if (type === 'connect') this.connectListeners.add(listener);
    if (type === 'disconnect') this.disconnectListeners.add(listener);
  }

  public removeEventListener(type: 'connect' | 'disconnect', listener: (event: HidConnectionEventLike) => void): void {
    if (type === 'connect') this.connectListeners.delete(listener);
    if (type === 'disconnect') this.disconnectListeners.delete(listener);
  }

  public emitConnect(device: HidDeviceLike): void {
    for (const listener of [...this.connectListeners]) listener({ device });
  }

  public emitDisconnect(device: HidDeviceLike): void {
    for (const listener of [...this.disconnectListeners]) listener({ device });
  }
}

const ZERO_DEADZONE_PROFILE: SwitchCalibrationProfile = {
  leftStick: { deadzone: 0, offsetX: 0, offsetY: 0, invertX: false, invertY: false },
  rightStick: { deadzone: 0, offsetX: 0, offsetY: 0, invertX: false, invertY: false },
};

describe('Switch HID protocol parsing', () => {
  it('parses a hexadecimal 0x30 Standard Full report for Pro Controller buttons and 12-bit sticks', () => {
    // Byte 0: timer 0x42
    // Byte 1: battery 0x80 (full)
    // Byte 2 (right): B (0x04) + A (0x08) + R (0x40) = 0x4c
    // Byte 3 (shared): Plus (0x02) + Home (0x10) = 0x12
    // Byte 4 (left): Up (0x02) + L (0x40) + ZL (0x80) = 0xc2
    // Bytes 5..7 (left stick): X=3648 (0xe40 -> +1.0), Y=2048 (0x800 -> 0.0) => 40 0e 80
    // Bytes 8..10 (right stick): X=2048 (0x800 -> 0.0), Y=3648 (0xe40 -> +1.0) => 00 08 e4
    const report = hexToDataView('42 80 4c 12 c2 40 0e 80 00 08 e4 00');
    const raw = createEmptyRawDeviceState();

    expect(parseInputReport30(report, raw, 'pro', 1234)).toBe(true);
    expect(raw.batteryLevel).toBe(4);
    expect(raw.lastReportTimestamp).toBe(1234);
    expect(raw.b).toBe(true);
    expect(raw.a).toBe(true);
    expect(raw.x).toBe(false);
    expect(raw.y).toBe(false);
    expect(raw.r).toBe(true);
    expect(raw.zr).toBe(false);
    expect(raw.plus).toBe(true);
    expect(raw.minus).toBe(false);
    expect(raw.home).toBe(true);
    expect(raw.capture).toBe(false);
    expect(raw.up).toBe(true);
    expect(raw.l).toBe(true);
    expect(raw.zl).toBe(true);
    expect(raw.leftStickX).toBeCloseTo(1, 3);
    expect(raw.leftStickY).toBeCloseTo(0, 3);
    expect(raw.rightStickX).toBeCloseTo(0, 3);
    expect(raw.rightStickY).toBeCloseTo(1, 3);
  });

  it('decodes SL/SR from byte 4 for Joy-Con L and byte 2 for Joy-Con R', () => {
    const rawL = createEmptyRawDeviceState();
    parseInputReport30(makeReport30({ leftButtons: 0x30 }), rawL, 'joycon-l');
    expect(rawL.sl).toBe(true);
    expect(rawL.sr).toBe(true);

    const rawR = createEmptyRawDeviceState();
    parseInputReport30(makeReport30({ rightButtons: 0x20 }), rawR, 'joycon-r');
    expect(rawR.sl).toBe(true);
    expect(rawR.sr).toBe(false);
  });

  it('builds valid subcommands for input report mode and player LEDs', () => {
    const modeCmd = buildSetInputReportModeCommand(3, SWITCH_REPORT_IDS.standardFull);
    expect(modeCmd[0]).toBe(3);
    expect(modeCmd[9]).toBe(SWITCH_SUBCOMMANDS.setInputReportMode);
    expect(modeCmd[10]).toBe(0x30);

    expect(playerSlotToLedMask(0)).toBe(0x01);
    expect(playerSlotToLedMask(1)).toBe(0x03);
    expect(playerSlotToLedMask(2)).toBe(0x07);
    expect(playerSlotToLedMask(3)).toBe(0x0f);
    expect(playerSlotToLedMask(-1)).toBe(0x00);

    const ledCmd = buildSetPlayerLightsCommand(5, 1);
    expect(ledCmd[0]).toBe(5);
    expect(ledCmd[9]).toBe(SWITCH_SUBCOMMANDS.setPlayerLights);
    expect(ledCmd[10]).toBe(0x03);
  });
});

describe('Switch logical mapping and 90-degree stick rotation (Y-down)', () => {
  it('maps Pro Controller face buttons and converts sticks to Y-down', () => {
    const raw = createEmptyRawDeviceState();
    raw.b = true;
    raw.x = true;
    raw.l = true;
    raw.zr = true;
    raw.plus = true;
    raw.leftStickX = 0.6;
    raw.leftStickY = 0.8; // Native up -> canonical Y-down -0.8
    raw.rightStickX = -0.3;
    raw.rightStickY = -0.4; // Native down -> canonical Y-down +0.4

    const out = createEmptyControllerState(0);
    mapProToCanonical(raw, ZERO_DEADZONE_PROFILE, out);

    expect(out.activeGrip).toBe('pro');
    expect(out.south).toBe(true);
    expect(out.north).toBe(true);
    expect(out.east).toBe(false);
    expect(out.west).toBe(false);
    expect(out.shoulderL).toBe(true);
    expect(out.triggerR).toBe(true);
    expect(out.start).toBe(true);
    expect(out.leftStick.x).toBeCloseTo(0.6, 4);
    expect(out.leftStick.y).toBeCloseTo(-0.8, 4);
    expect(out.rightStick.x).toBeCloseTo(-0.3, 4);
    expect(out.rightStick.y).toBeCloseTo(0.4, 4);
  });

  it('combines Joy-Con L and Joy-Con R in dual mode', () => {
    const left = createEmptyRawDeviceState();
    const right = createEmptyRawDeviceState();
    left.l = true;
    left.zl = true;
    left.minus = true;
    left.capture = true;
    left.up = true;
    left.leftStickX = -1;
    left.leftStickY = 0;

    right.a = true;
    right.r = true;
    right.plus = true;
    right.home = true;
    right.rightStickX = 0;
    right.rightStickY = 1; // Native up -> Y-down -1

    const out = createEmptyControllerState(0);
    mapDualToCanonical(left, right, ZERO_DEADZONE_PROFILE, out);

    expect(out.activeGrip).toBe('dual');
    expect(out.east).toBe(true);
    expect(out.shoulderL).toBe(true);
    expect(out.shoulderR).toBe(true);
    expect(out.triggerL).toBe(true);
    expect(out.start).toBe(true);
    expect(out.select).toBe(true);
    expect(out.home).toBe(true);
    expect(out.capture).toBe(true);
    expect(out.dpad.up).toBe(true);
    expect(out.leftStick.x).toBeCloseTo(-1, 4);
    expect(out.rightStick.y).toBeCloseTo(-1, 4);
  });

  it('remaps Single Joy-Con L horizontal buttons and rotates stick 90 deg CCW (Y-down)', () => {
    const raw = createEmptyRawDeviceState();
    raw.left = true;  // south
    raw.down = true;  // east
    raw.sl = true;    // shoulderL
    raw.sr = true;    // shoulderR
    raw.l = true;     // triggerL
    raw.minus = true; // start

    const out = createEmptyControllerState(0);

    // Push horizontal stick RIGHT => native down (rawY = -1)
    raw.leftStickX = 0;
    raw.leftStickY = -1;
    mapSingleLeftToCanonical(raw, ZERO_DEADZONE_PROFILE, out);
    expect(out.activeGrip).toBe('single-l');
    expect(out.south).toBe(true);
    expect(out.east).toBe(true);
    expect(out.west).toBe(false);
    expect(out.north).toBe(false);
    expect(out.shoulderL).toBe(true);
    expect(out.shoulderR).toBe(true);
    expect(out.triggerL).toBe(true);
    expect(out.start).toBe(true);
    expect(out.leftStick.x).toBeCloseTo(1, 4);
    expect(out.leftStick.y).toBeCloseTo(0, 4);

    // Push horizontal stick UP => native right (rawX = +1) => Y-down -1
    raw.leftStickX = 1;
    raw.leftStickY = 0;
    mapSingleLeftToCanonical(raw, ZERO_DEADZONE_PROFILE, out);
    expect(out.leftStick.x).toBeCloseTo(0, 4);
    expect(out.leftStick.y).toBeCloseTo(-1, 4);

    // Push horizontal stick DOWN => native left (rawX = -1) => Y-down +1
    raw.leftStickX = -1;
    raw.leftStickY = 0;
    mapSingleLeftToCanonical(raw, ZERO_DEADZONE_PROFILE, out);
    expect(out.leftStick.x).toBeCloseTo(0, 4);
    expect(out.leftStick.y).toBeCloseTo(1, 4);
  });

  it('remaps Single Joy-Con R horizontal physical buttons (A=south, X=east, B=west, Y=north) and rotates stick 90 deg CW (Y-down)', () => {
    const raw = createEmptyRawDeviceState();
    raw.a = true; // south
    raw.y = true; // north
    raw.sl = true;
    raw.sr = true;
    raw.plus = true;

    const out = createEmptyControllerState(0);

    // Push horizontal stick RIGHT => native up (rawY = +1)
    raw.rightStickX = 0;
    raw.rightStickY = 1;
    mapSingleRightToCanonical(raw, ZERO_DEADZONE_PROFILE, out);
    expect(out.activeGrip).toBe('single-r');
    expect(out.south).toBe(true);
    expect(out.north).toBe(true);
    expect(out.east).toBe(false);
    expect(out.west).toBe(false);
    expect(out.shoulderL).toBe(true);
    expect(out.shoulderR).toBe(true);
    expect(out.start).toBe(true);
    expect(out.leftStick.x).toBeCloseTo(1, 4);
    expect(out.leftStick.y).toBeCloseTo(0, 4);

    // Push horizontal stick UP => native left (rawX = -1) => Y-down -1
    raw.rightStickX = -1;
    raw.rightStickY = 0;
    mapSingleRightToCanonical(raw, ZERO_DEADZONE_PROFILE, out);
    expect(out.leftStick.x).toBeCloseTo(0, 4);
    expect(out.leftStick.y).toBeCloseTo(-1, 4);

    // Push horizontal stick DOWN => native right (rawX = +1) => Y-down +1
    raw.rightStickX = 1;
    raw.rightStickY = 0;
    mapSingleRightToCanonical(raw, ZERO_DEADZONE_PROFILE, out);
    expect(out.leftStick.x).toBeCloseTo(0, 4);
    expect(out.leftStick.y).toBeCloseTo(1, 4);
  });

  it('maps standalone vertical Joy-Con L and R (upright 1-handed modes, unrotated Y-down stick)', () => {
    const rawL = createEmptyRawDeviceState();
    rawL.down = true;  // south
    rawL.right = true; // east
    rawL.l = true;     // shoulderL
    rawL.zl = true;    // triggerL
    rawL.minus = true; // start
    rawL.leftStickX = 0.6;
    rawL.leftStickY = 0.8; // Native up -> canonical Y-down -0.8

    const outL = createEmptyControllerState(0);
    mapVerticalLeftToCanonical(rawL, ZERO_DEADZONE_PROFILE, outL);
    expect(outL.activeGrip).toBe('vertical-l');
    expect(outL.south).toBe(true);
    expect(outL.east).toBe(true);
    expect(outL.shoulderL).toBe(true);
    expect(outL.triggerL).toBe(true);
    expect(outL.start).toBe(true);
    expect(outL.leftStick.x).toBeCloseTo(0.6, 4);
    expect(outL.leftStick.y).toBeCloseTo(-0.8, 4);

    const rawR = createEmptyRawDeviceState();
    rawR.b = true;    // south
    rawR.a = true;    // east
    rawR.x = true;    // north
    rawR.r = true;    // shoulderR
    rawR.zr = true;   // triggerR
    rawR.plus = true; // start
    rawR.rightStickX = -0.6;
    rawR.rightStickY = -0.8; // Native down -> canonical Y-down +0.8

    const outR = createEmptyControllerState(1);
    mapVerticalRightToCanonical(rawR, ZERO_DEADZONE_PROFILE, outR);
    expect(outR.activeGrip).toBe('vertical-r');
    expect(outR.south).toBe(true);
    expect(outR.east).toBe(true);
    expect(outR.north).toBe(true);
    expect(outR.west).toBe(false);
    expect(outR.shoulderR).toBe(true);
    expect(outR.triggerR).toBe(true);
    expect(outR.start).toBe(true);
    expect(outR.leftStick.x).toBeCloseTo(-0.6, 4);
    expect(outR.leftStick.y).toBeCloseTo(0.8, 4);
  });
});

describe('Calibration persistence and stick processing', () => {
  it('applies drift offsets, axis inversion, and rescaled radial deadzone', () => {
    const cal: StickCalibration = {
      deadzone: 0.2,
      offsetX: 0.1,
      offsetY: -0.05,
      invertX: true,
      invertY: false,
    };
    const out = { x: 0, y: 0 };

    // Drift at rest (0.1, -0.05) should cancel out to (0, 0)
    applyStickCalibration(0.1, -0.05, cal, out);
    expect(out.x).toBe(0);
    expect(out.y).toBe(0);

    // Inside deadzone after offset removal
    applyStickCalibration(0.25, -0.05, cal, out);
    expect(out.x).toBe(0);
    expect(out.y).toBe(0);

    // Beyond deadzone with invertX: rawX=0.7 -> after offset = 0.6 -> invertX = -0.6 -> rescaled (0.6-0.2)/0.8 = 0.5
    applyStickCalibration(0.7, -0.05, cal, out);
    expect(out.x).toBeCloseTo(-0.5, 4);
    expect(out.y).toBeCloseTo(0, 4);
  });

  it('serializes, parses, and resolves calibration profiles by precedence (default < kind < slot < device)', () => {
    const cfg = createDefaultCalibrationConfig();
    cfg.defaultProfile.leftStick.deadzone = 0.15;
    cfg.byKind = { 'joycon-l': { leftStick: { offsetX: 0.08 } } };
    cfg.bySlot = { '0': { leftStick: { invertY: true } } };
    cfg.byDeviceId = { 'switch-hid-1': { leftStick: { deadzone: 0.25 } } };

    const json = serializeCalibrationConfig(cfg);
    const parsed = parseCalibrationConfig(json);
    const resolved = resolveCalibrationProfile(parsed, {
      deviceKind: 'joycon-l',
      slotIndex: 0,
      deviceId: 'switch-hid-1',
    });

    expect(resolved.leftStick.deadzone).toBe(0.25);
    expect(resolved.leftStick.offsetX).toBe(0.08);
    expect(resolved.leftStick.invertY).toBe(true);
  });
});

describe('SwitchControllerManager (WebHID lifecycle, runtime grip switching, LEDs, fallback)', () => {
  it('enforces secure context for WebHID requestDevices', async () => {
    const hid = new MockHid();
    const manager = new SwitchControllerManager({
      hid,
      isSecureContext: () => false,
    });

    await expect(manager.requestDevices()).rejects.toThrow(/secure context/i);
    manager.dispose();
  });

  it('handles pairing, runtime dual/single switching with LED updates, and clean disconnect/reconnect', async () => {
    const hid = new MockHid();
    const joyL = new MockHidDevice(SWITCH_PRODUCT_IDS.joyConL, 'Joy-Con (L)');
    const joyR = new MockHidDevice(SWITCH_PRODUCT_IDS.joyConR, 'Joy-Con (R)');
    hid.pickerDevices = [joyL, joyR];

    const manager = new SwitchControllerManager({
      hid,
      isSecureContext: () => true,
      autoAssign: true,
    });

    const connected = await manager.requestDevices();
    expect(connected).toHaveLength(2);
    expect(joyL.opened).toBe(true);
    expect(joyR.opened).toBe(true);

    // Initially auto-assigned to slots 0 (single-l) and 1 (single-r)
    expect(manager.getSlotInfo(0).activeGrip).toBe('single-l');
    expect(manager.getSlotInfo(1).activeGrip).toBe('single-r');

    // Switch slot 0 to dual in runtime -> combines L + R into slot 0 and sets both LEDs to slot 0 (0x01)
    expect(manager.setSlotGripMode(0, 'dual')).toBe(true);
    expect(manager.getSlotInfo(0).activeGrip).toBe('dual');
    expect(manager.getSlotInfo(1).deviceIds).toHaveLength(0);

    const lastLedL = joyL.sentReports.filter((r) => r.data[9] === SWITCH_SUBCOMMANDS.setPlayerLights).pop();
    const lastLedR = joyR.sentReports.filter((r) => r.data[9] === SWITCH_SUBCOMMANDS.setPlayerLights).pop();
    expect(lastLedL?.data[10]).toBe(0x01);
    expect(lastLedR?.data[10]).toBe(0x01);

    // Feed input reports outside the frame loop (as WebHID does)
    joyL.emitInputReport(SWITCH_REPORT_IDS.standardFull, makeReport30({ leftButtons: 0x40, leftStick: [3448, 2048] }));
    joyR.emitInputReport(SWITCH_REPORT_IDS.standardFull, makeReport30({ rightButtons: 0x04 }));

    manager.update();
    const dualState = manager.getSlotState(0);
    expect(dualState.connected).toBe(true);
    expect(dualState.activeGrip).toBe('dual');
    expect(dualState.shoulderL).toBe(true);
    expect(dualState.south).toBe(true);
    expect(dualState.leftStick.x).toBeGreaterThan(0.8);

    // Split back to single in runtime -> L stays in slot 0 (LED 0x01), R moves to slot 1 (LED 0x03)
    expect(manager.setSlotGripMode(0, 'single')).toBe(true);
    expect(manager.getSlotInfo(0).activeGrip).toBe('single-l');
    expect(manager.getSlotInfo(1).activeGrip).toBe('single-r');

    const splitLedR = joyR.sentReports.filter((r) => r.data[9] === SWITCH_SUBCOMMANDS.setPlayerLights).pop();
    expect(splitLedR?.data[10]).toBe(0x03);

    // Switch single Joy-Cons to upright vertical mode in runtime (e.g. 2-player golf)
    expect(manager.setSlotGripMode(0, 'vertical')).toBe(true);
    expect(manager.setSlotGripMode(1, 'vertical')).toBe(true);
    expect(manager.getSlotInfo(0).activeGrip).toBe('vertical-l');
    expect(manager.getSlotInfo(1).activeGrip).toBe('vertical-r');

    // Back to horizontal single for disconnect/reconnect check below
    expect(manager.setSlotGripMode(0, 'single')).toBe(true);

    // Disconnect Joy-Con L cleanly (e.g. Bluetooth sleep)
    const onDisconnect = vi.fn();
    manager.onDeviceDisconnected.on(onDisconnect);
    hid.emitDisconnect(joyL);
    expect(onDisconnect).toHaveBeenCalledTimes(1);
    expect(joyL.listenerCount).toBe(0);

    manager.update();
    expect(manager.getSlotState(0).connected).toBe(false);
    expect(manager.getSlotState(0).shoulderL).toBe(false);

    // Reconnect Joy-Con L cleanly -> re-attaches and restores slot 0
    hid.emitConnect(joyL);
    await Promise.resolve();
    await Promise.resolve();

    joyL.emitInputReport(SWITCH_REPORT_IDS.standardFull, makeReport30({ leftButtons: 0x08 })); // Left -> south in single-l
    manager.update();
    expect(manager.getSlotState(0).connected).toBe(true);
    expect(manager.getSlotState(0).south).toBe(true);

    manager.dispose();
  });

  it('loads project calibration JSON and falls back cleanly to Gamepad API per slot', () => {
    const fakeGamepad: GamepadLike = {
      id: 'Nintendo Switch Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)',
      index: 0,
      connected: true,
      mapping: 'standard',
      axes: [0.6, -0.5, 0, 0],
      buttons: Array.from({ length: 18 }, (_, i) => ({
        pressed: i === 0 || i === 5 || i === 9, // south, shoulderR, start
        value: i === 0 || i === 5 || i === 9 ? 1 : 0,
      })),
    };

    const manager = new SwitchControllerManager({
      hid: null,
      getGamepads: () => [fakeGamepad],
    });

    manager.loadCalibrationJson(JSON.stringify({
      version: 1,
      defaultProfile: {
        leftStick: { deadzone: 0.1, offsetX: 0.1, offsetY: 0, invertX: false, invertY: true },
        rightStick: { deadzone: 0.1, offsetX: 0, offsetY: 0, invertX: false, invertY: false },
      },
    }));

    manager.setSlotTransport(0, 'gamepad', 0);
    manager.update();

    const state = manager.getSlotState(0);
    expect(state.connected).toBe(true);
    expect(state.transport).toBe('gamepad');
    expect(state.activeGrip).toBe('pro');
    expect(state.south).toBe(true);
    expect(state.shoulderR).toBe(true);
    expect(state.start).toBe(true);
    // rawX=0.6, offsetX=0.1 -> 0.5; rawY=-0.5, invertY=true -> +0.5; radial deadzone 0.1 applied
    expect(state.leftStick.x).toBeGreaterThan(0.4);
    expect(state.leftStick.y).toBeGreaterThan(0.4);

    manager.dispose();
  });

  it('respects defaultJoyConMode for auto-assign (vertical 2-player and dual auto-pairing)', async () => {
    // 1. defaultJoyConMode: 'vertical' -> L and R auto-assign to slots 0 and 1 as vertical-l / vertical-r
    const hidVert = new MockHid();
    const l1 = new MockHidDevice(SWITCH_PRODUCT_IDS.joyConL, 'Joy-Con (L)');
    const r1 = new MockHidDevice(SWITCH_PRODUCT_IDS.joyConR, 'Joy-Con (R)');
    hidVert.pickerDevices = [l1, r1];

    const vertMgr = new SwitchControllerManager({
      hid: hidVert,
      isSecureContext: () => true,
      autoAssign: true,
      defaultJoyConMode: 'vertical',
    });
    await vertMgr.requestDevices();
    expect(vertMgr.getSlotInfo(0).activeGrip).toBe('vertical-l');
    expect(vertMgr.getSlotInfo(1).activeGrip).toBe('vertical-r');
    vertMgr.dispose();

    // 2. defaultJoyConMode: 'dual' -> connecting L then R automatically combines both into slot 0 as dual
    const hidDual = new MockHid();
    const l2 = new MockHidDevice(SWITCH_PRODUCT_IDS.joyConL, 'Joy-Con (L)');
    const r2 = new MockHidDevice(SWITCH_PRODUCT_IDS.joyConR, 'Joy-Con (R)');
    hidDual.pickerDevices = [l2, r2];

    const dualMgr = new SwitchControllerManager({
      hid: hidDual,
      isSecureContext: () => true,
      autoAssign: true,
      defaultJoyConMode: 'dual',
    });
    await dualMgr.requestDevices();
    expect(dualMgr.getSlotInfo(0).activeGrip).toBe('dual');
    expect(dualMgr.getSlotInfo(0).deviceIds).toHaveLength(2);
    expect(dualMgr.getSlotInfo(1).deviceIds).toHaveLength(0);
    dualMgr.dispose();
  });
});

describe('Switch IMU (accelerometer & gyroscope) and HD Rumble', () => {
  it('decodes 3 int16 little-endian IMU samples from report 0x30 into G and deg/s', () => {
    // 4098 LSB * 0.000244 ≈ 1.0 G; 1000 LSB * 0.070 = 70 deg/s
    const report = makeReport30({
      imuSamples: [
        [4098, 0, -4098, 1000, -500, 0],
        [4098, 0, -4098, 1000, -500, 0],
        [4098, 0, -4098, 1000, -500, 0],
      ],
    });

    const raw = createEmptyRawDeviceState();
    expect(parseInputReport30(report, raw, 'pro', 555)).toBe(true);
    expect(raw.imuAvailable).toBe(true);
    expect(raw.imuSampleCount).toBe(3);
    expect(raw.accelX).toBeCloseTo(4098 * SWITCH_ACCEL_G_PER_LSB, 4);
    expect(raw.accelY).toBeCloseTo(0, 4);
    expect(raw.accelZ).toBeCloseTo(-4098 * SWITCH_ACCEL_G_PER_LSB, 4);
    expect(raw.gyroX).toBeCloseTo(1000 * SWITCH_GYRO_DPS_PER_LSB, 4);
    expect(raw.gyroY).toBeCloseTo(-500 * SWITCH_GYRO_DPS_PER_LSB, 4);
    expect(raw.gyroZ).toBeCloseTo(0, 4);
  });

  it('applies gyro calibration bias/deadzone and exposes primary/secondary motion in dual mode', () => {
    const outVec = { x: 0, y: 0, z: 0 };
    applyGyroCalibration(1.2, -0.3, 15.0, { deadzone: 1.0, offsetX: 0.5, offsetY: 0, offsetZ: 2.0 }, outVec);
    expect(outVec.x).toBe(0); // |1.2 - 0.5| = 0.7 <= 1.0
    expect(outVec.y).toBe(0); // |-0.3| <= 1.0
    expect(outVec.z).toBeCloseTo(13.0, 4);

    const leftRaw = createEmptyRawDeviceState();
    leftRaw.imuAvailable = true;
    leftRaw.imuSampleCount = 3;
    leftRaw.accelX = 0.2;
    leftRaw.accelY = 0.4;
    leftRaw.accelZ = 1.0;
    leftRaw.gyroX = 10;

    const rightRaw = createEmptyRawDeviceState();
    rightRaw.imuAvailable = true;
    rightRaw.imuSampleCount = 3;
    rightRaw.accelX = 0.5;
    rightRaw.accelY = 0.6;
    rightRaw.accelZ = 1.0;
    rightRaw.gyroY = 20;

    const out = createEmptyControllerState(0);
    mapDualToCanonical(leftRaw, rightRaw, ZERO_DEADZONE_PROFILE, out);

    // Primary motion is Joy-Con R (mirrored Y/Z)
    expect(out.motion.available).toBe(true);
    expect(out.motion.accel.x).toBeCloseTo(0.5, 4);
    expect(out.motion.accel.y).toBeCloseTo(-0.6, 4);
    expect(out.motion.accel.z).toBeCloseTo(-1.0, 4);
    expect(out.motion.gyro.y).toBeCloseTo(-20, 4);

    // Secondary motion is Joy-Con L
    expect(out.secondaryMotion.available).toBe(true);
    expect(out.secondaryMotion.accel.x).toBeCloseTo(0.2, 4);
    expect(out.secondaryMotion.accel.y).toBeCloseTo(0.4, 4);
    expect(out.secondaryMotion.gyro.x).toBeCloseTo(10, 4);
  });

  it('encodes HD Rumble payloads and builds IMU/vibration enable subcommands', () => {
    const neutral = new Uint8Array(4);
    encodeHdRumble(160, 320, 0, neutral, 0);
    expect(Array.from(neutral)).toEqual(Array.from(NEUTRAL_RUMBLE_MOTOR));

    const active = new Uint8Array(4);
    encodeHdRumble(160, 320, 0.75, active, 0);
    expect(Array.from(active)).not.toEqual(Array.from(NEUTRAL_RUMBLE_MOTOR));

    const report = buildRumbleReport(7, SWITCH_RUMBLE_PRESETS.impact, null);
    expect(report.byteLength).toBe(9);
    expect(report[0]).toBe(7);
    expect(Array.from(report.slice(5, 9))).toEqual(Array.from(NEUTRAL_RUMBLE_MOTOR));

    const imuCmd = buildEnableImuCommand(1, true);
    expect(imuCmd[9]).toBe(SWITCH_SUBCOMMANDS.enableImu);
    expect(imuCmd[10]).toBe(0x01);

    const vibCmd = buildEnableVibrationCommand(2, true);
    expect(vibCmd[9]).toBe(SWITCH_SUBCOMMANDS.enableVibration);
    expect(vibCmd[10]).toBe(0x01);
  });

  it('enables IMU and vibration on attach, sends HD Rumble 0x10 with auto-stop, and supports Gamepad fallback rumble', async () => {
    vi.useFakeTimers();
    try {
      const hid = new MockHid();
      const pro = new MockHidDevice(SWITCH_PRODUCT_IDS.proController, 'Pro Controller');
      hid.pickerDevices = [pro];

      const manager = new SwitchControllerManager({
        hid,
        isSecureContext: () => true,
        autoAssign: true,
      });

      await manager.requestDevices();

      // Verify attachDevice sent mode 0x30, enableImu (0x40), and enableVibration (0x48)
      const subcmds = pro.sentReports
        .filter((r) => r.reportId === SWITCH_REPORT_IDS.subcommand)
        .map((r) => r.data[9]);
      expect(subcmds).toContain(SWITCH_SUBCOMMANDS.setInputReportMode);
      expect(subcmds).toContain(SWITCH_SUBCOMMANDS.enableImu);
      expect(subcmds).toContain(SWITCH_SUBCOMMANDS.enableVibration);

      // Trigger timed HD Rumble on slot 0
      const ok = await manager.rumbleSlot(0, { lowFreq: 160, highFreq: 320, amplitude: 0.8, durationMs: 100 });
      expect(ok).toBe(true);

      const rumbleReportsBefore = pro.sentReports.filter((r) => r.reportId === SWITCH_REPORT_IDS.rumbleOnly);
      expect(rumbleReportsBefore).toHaveLength(1);
      expect(Array.from(rumbleReportsBefore[0].data.slice(1, 5))).not.toEqual(Array.from(NEUTRAL_RUMBLE_MOTOR));

      // Advance timer -> auto-stop sends neutral rumble report 0x10
      await vi.advanceTimersByTimeAsync(110);
      const rumbleReportsAfter = pro.sentReports.filter((r) => r.reportId === SWITCH_REPORT_IDS.rumbleOnly);
      expect(rumbleReportsAfter).toHaveLength(2);
      expect(Array.from(rumbleReportsAfter[1].data.slice(1, 5))).toEqual(Array.from(NEUTRAL_RUMBLE_MOTOR));

      manager.dispose();

      // Gamepad API fallback rumble via vibrationActuator
      const playEffect = vi.fn().mockResolvedValue('complete');
      const reset = vi.fn().mockResolvedValue('complete');
      const gp: GamepadLike = {
        id: 'Pro Controller',
        index: 0,
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: [],
        vibrationActuator: { playEffect, reset },
      };

      const gpManager = new SwitchControllerManager({
        hid: null,
        getGamepads: () => [gp],
      });
      gpManager.setSlotTransport(0, 'gamepad', 0);

      expect(await gpManager.rumbleSlot(0, { amplitude: 0.6, durationMs: 80 })).toBe(true);
      expect(playEffect).toHaveBeenCalledWith('dual-rumble', expect.objectContaining({
        duration: 80,
        weakMagnitude: 0.6,
        strongMagnitude: 0.6,
      }));

      gpManager.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
