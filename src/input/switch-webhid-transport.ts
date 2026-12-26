/**
 * @fileoverview WebHID transport layer for Nintendo Switch controllers.
 * Parses incoming `inputreport` packets directly into pre-allocated raw state buffers,
 * completely isolated from the WebGL2 render loop.
 */
import { Signal } from '../core/signal';
import {
  buildEnableImuCommand,
  buildEnableVibrationCommand,
  buildSetInputReportModeCommand,
  buildSetPlayerLightsCommand,
  parseSwitchInputReport,
  SWITCH_REPORT_IDS,
} from './switch-hid-protocol';
import { buildRumbleReport, type SwitchRumbleParams } from './switch-rumble';
import {
  createEmptyRawDeviceState,
  getSwitchDeviceKind,
  NINTENDO_VENDOR_ID,
  resetRawDeviceState,
  SWITCH_PRODUCT_IDS,
  type HidConnectionEventLike,
  type HidDeviceLike,
  type HidInputReportEventLike,
  type HidLike,
  type SwitchDeviceInfo,
  type SwitchDeviceKind,
  type SwitchRawDeviceState,
} from './switch-types';

/** Options for constructing a SwitchWebHidTransport (mainly for dependency injection in tests). */
export interface SwitchWebHidTransportOptions {
  /** Custom HID implementation (defaults to `navigator.hid` when available). */
  hid?: HidLike | null;
  /** Custom secure-context check (defaults to `globalThis.isSecureContext`). */
  isSecureContext?: () => boolean;
}

interface ManagedHidDevice {
  id: string;
  device: HidDeviceLike;
  kind: SwitchDeviceKind;
  rawState: SwitchRawDeviceState;
  packetCounter: number;
  connected: boolean;
  onInputReport: (event: HidInputReportEventLike) => void;
}

/** WebHID filters matching supported Nintendo Switch controllers. */
export const SWITCH_WEBHID_FILTERS: ReadonlyArray<{ vendorId: number; productId: number }> = Object.freeze([
  { vendorId: NINTENDO_VENDOR_ID, productId: SWITCH_PRODUCT_IDS.joyConL },
  { vendorId: NINTENDO_VENDOR_ID, productId: SWITCH_PRODUCT_IDS.joyConR },
  { vendorId: NINTENDO_VENDOR_ID, productId: SWITCH_PRODUCT_IDS.proController },
]);

function getDefaultHid(): HidLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { hid?: HidLike };
  return nav.hid ?? null;
}

function defaultIsSecureContext(): boolean {
  if (typeof globalThis === 'undefined') return false;
  if (typeof (globalThis as { isSecureContext?: unknown }).isSecureContext === 'boolean') {
    return (globalThis as { isSecureContext: boolean }).isSecureContext;
  }
  const loc = (globalThis as { location?: { protocol?: string; hostname?: string } }).location;
  if (!loc) return false;
  return (
    loc.protocol === 'https:' ||
    loc.hostname === 'localhost' ||
    loc.hostname === '127.0.0.1'
  );
}

/** Returns true when WebHID is available in the current environment. */
export function isWebHidSupported(hidOverride?: HidLike | null): boolean {
  const hid = hidOverride !== undefined ? hidOverride : getDefaultHid();
  return Boolean(hid && typeof hid.requestDevice === 'function' && typeof hid.getDevices === 'function');
}

/**
 * Manages WebHID connections, `inputreport` decoding, reconnects, and player LED subcommands
 * for Nintendo Switch controllers.
 */
export class SwitchWebHidTransport {
  /** Emitted whenever a supported Switch controller is opened and ready. */
  public readonly onDeviceConnected = new Signal<SwitchDeviceInfo>();
  /** Emitted whenever a managed Switch controller disconnects or is detached. */
  public readonly onDeviceDisconnected = new Signal<SwitchDeviceInfo>();

  private readonly hid: HidLike | null;
  private readonly checkSecureContext: () => boolean;
  private readonly devices = new Map<string, ManagedHidDevice>();
  private readonly deviceIds = new WeakMap<HidDeviceLike, string>();
  private nextId = 1;
  private disposed = false;

  constructor(options: SwitchWebHidTransportOptions = {}) {
    this.hid = options.hid !== undefined ? options.hid : getDefaultHid();
    this.checkSecureContext = options.isSecureContext ?? defaultIsSecureContext;

    if (this.hid) {
      this.hid.addEventListener('connect', this.handleHidConnect);
      this.hid.addEventListener('disconnect', this.handleHidDisconnect);
    }
  }

  /** Whether WebHID is supported in this environment. */
  public get supported(): boolean {
    return isWebHidSupported(this.hid);
  }

  /** Whether the runtime is in a secure context (`https` or `localhost`) required by WebHID. */
  public get secureContext(): boolean {
    return this.checkSecureContext();
  }

  /**
   * Prompts the user to pair Nintendo Switch controllers via WebHID.
   * Must be called from a user gesture in a secure context (`https` or `localhost`).
   */
  public async requestDevices(): Promise<SwitchDeviceInfo[]> {
    if (this.disposed) return [];
    if (!this.secureContext) {
      throw new Error('WebHID requires a secure context (HTTPS or localhost).');
    }
    if (!this.hid) {
      throw new Error('WebHID is not supported in this browser.');
    }

    const picked = await this.hid.requestDevice({
      filters: SWITCH_WEBHID_FILTERS.map((f) => ({ vendorId: f.vendorId, productId: f.productId })),
    });

    const connected: SwitchDeviceInfo[] = [];
    for (const device of picked) {
      const info = await this.attachDevice(device);
      if (info) connected.push(info);
    }
    return connected;
  }

  /**
   * Reconnects any previously authorized Nintendo Switch controllers without showing a picker.
   */
  public async connectAuthorizedDevices(): Promise<SwitchDeviceInfo[]> {
    if (this.disposed || !this.hid || !this.secureContext) return [];
    const authorized = await this.hid.getDevices();
    const connected: SwitchDeviceInfo[] = [];
    for (const device of authorized) {
      const info = await this.attachDevice(device);
      if (info) connected.push(info);
    }
    return connected;
  }

  /**
   * Opens, configures (Standard Full Mode 0x30), and attaches an inputreport listener to a HID device.
   */
  public async attachDevice(device: HidDeviceLike): Promise<SwitchDeviceInfo | null> {
    if (this.disposed) return null;
    const kind = getSwitchDeviceKind(device.vendorId, device.productId);
    if (!kind) return null;

    const id = this.getOrCreateDeviceId(device);
    const existing = this.devices.get(id);
    if (existing && existing.connected) {
      return this.toDeviceInfo(existing);
    }

    if (!device.opened) {
      await device.open();
    }

    const rawState = existing ? existing.rawState : createEmptyRawDeviceState();
    resetRawDeviceState(rawState);

    const onInputReport = (event: HidInputReportEventLike): void => {
      parseSwitchInputReport(event.reportId, event.data, rawState, kind, event.timeStamp ?? 0);
    };

    const entry: ManagedHidDevice = {
      id,
      device,
      kind,
      rawState,
      packetCounter: existing ? existing.packetCounter : 0,
      connected: true,
      onInputReport,
    };

    this.devices.set(id, entry);
    device.addEventListener('inputreport', onInputReport);

    // Switch controller to Standard Full Mode (0x30) for 60Hz reports with 12-bit sticks and IMU
    await this.sendSubcommandSafe(entry, (counter) =>
      buildSetInputReportModeCommand(counter, SWITCH_REPORT_IDS.standardFull),
    );
    // Enable 6-axis IMU (accelerometer + gyroscope) and HD Rumble vibration
    await this.sendSubcommandSafe(entry, (counter) => buildEnableImuCommand(counter, true));
    await this.sendSubcommandSafe(entry, (counter) => buildEnableVibrationCommand(counter, true));

    const info = this.toDeviceInfo(entry);
    this.onDeviceConnected.emit(info);
    return info;
  }

  /**
   * Detaches a device, removes its inputreport listener, and resets its raw state.
   */
  public detachDevice(deviceId: string): void {
    const entry = this.devices.get(deviceId);
    if (!entry || !entry.connected) return;

    entry.device.removeEventListener('inputreport', entry.onInputReport);
    entry.connected = false;
    resetRawDeviceState(entry.rawState);

    this.onDeviceDisconnected.emit(this.toDeviceInfo(entry));
  }

  /** Returns the pre-allocated raw state buffer for a connected device, or null if disconnected. */
  public getRawState(deviceId: string): SwitchRawDeviceState | null {
    const entry = this.devices.get(deviceId);
    return entry && entry.connected ? entry.rawState : null;
  }

  /** Returns metadata for a specific managed device. */
  public getDeviceInfo(deviceId: string): SwitchDeviceInfo | null {
    const entry = this.devices.get(deviceId);
    return entry ? this.toDeviceInfo(entry) : null;
  }

  /** Lists all currently connected WebHID Switch devices. */
  public getConnectedDevices(): SwitchDeviceInfo[] {
    const list: SwitchDeviceInfo[] = [];
    for (const entry of this.devices.values()) {
      if (entry.connected) list.push(this.toDeviceInfo(entry));
    }
    return list;
  }

  /**
   * Sets the player indicator LEDs on a connected Switch controller.
   * Pass a negative slotIndex to turn LEDs off.
   */
  public async setPlayerLights(deviceId: string, slotIndex: number, flashing = false): Promise<boolean> {
    const entry = this.devices.get(deviceId);
    if (!entry || !entry.connected) return false;
    return this.sendSubcommandSafe(entry, (counter) =>
      buildSetPlayerLightsCommand(counter, slotIndex, flashing),
    );
  }

  /** Enables or disables the 6-axis IMU (accelerometer + gyroscope) on a connected device. */
  public async setImuEnabled(deviceId: string, enabled: boolean): Promise<boolean> {
    const entry = this.devices.get(deviceId);
    if (!entry || !entry.connected) return false;
    return this.sendSubcommandSafe(entry, (counter) => buildEnableImuCommand(counter, enabled));
  }

  /** Enables or disables HD Rumble vibration hardware on a connected device. */
  public async setVibrationEnabled(deviceId: string, enabled: boolean): Promise<boolean> {
    const entry = this.devices.get(deviceId);
    if (!entry || !entry.connected) return false;
    return this.sendSubcommandSafe(entry, (counter) => buildEnableVibrationCommand(counter, enabled));
  }

  /**
   * Sends a fast rumble-only report (0x10) to a connected Switch controller.
   * Pass null or amplitude 0 to stop vibration on the corresponding motor.
   */
  public async sendRumble(
    deviceId: string,
    left: SwitchRumbleParams | null,
    right: SwitchRumbleParams | null = left,
  ): Promise<boolean> {
    const entry = this.devices.get(deviceId);
    if (!entry || !entry.connected || !entry.device.opened) return false;
    const counter = entry.packetCounter;
    entry.packetCounter = (entry.packetCounter + 1) & 0x0f;
    try {
      await entry.device.sendReport(
        SWITCH_REPORT_IDS.rumbleOnly,
        buildRumbleReport(counter, left, right),
      );
      return true;
    } catch {
      return false;
    }
  }

  /** Releases all global and per-device listeners. */
  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.hid) {
      this.hid.removeEventListener('connect', this.handleHidConnect);
      this.hid.removeEventListener('disconnect', this.handleHidDisconnect);
    }

    for (const entry of this.devices.values()) {
      if (entry.connected) {
        entry.device.removeEventListener('inputreport', entry.onInputReport);
        entry.connected = false;
        resetRawDeviceState(entry.rawState);
      }
    }
    this.devices.clear();
    this.onDeviceConnected.clear();
    this.onDeviceDisconnected.clear();
  }

  private handleHidConnect = (event: HidConnectionEventLike): void => {
    void this.attachDevice(event.device).catch(() => {
      // Ignore transient open errors during Bluetooth wake-up
    });
  };

  private handleHidDisconnect = (event: HidConnectionEventLike): void => {
    const id = this.deviceIds.get(event.device);
    if (id) {
      this.detachDevice(id);
    }
  };

  private async sendSubcommandSafe(
    entry: ManagedHidDevice,
    buildPayload: (counter: number) => Uint8Array<ArrayBuffer>,
  ): Promise<boolean> {
    if (!entry.connected || !entry.device.opened) return false;
    const counter = entry.packetCounter;
    entry.packetCounter = (entry.packetCounter + 1) & 0x0f;
    try {
      await entry.device.sendReport(SWITCH_REPORT_IDS.subcommand, buildPayload(counter));
      return true;
    } catch {
      return false;
    }
  }

  private getOrCreateDeviceId(device: HidDeviceLike): string {
    let id = this.deviceIds.get(device);
    if (!id) {
      id = `switch-hid-${this.nextId++}`;
      this.deviceIds.set(device, id);
    }
    return id;
  }

  private toDeviceInfo(entry: ManagedHidDevice): SwitchDeviceInfo {
    return {
      id: entry.id,
      kind: entry.kind,
      productId: entry.device.productId,
      productName: entry.device.productName,
      connected: entry.connected,
    };
  }
}
