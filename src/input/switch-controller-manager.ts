/**
 * @fileoverview Player slot manager coordinating Nintendo Switch WebHID controllers,
 * runtime dual/single grip switching, player LEDs, project calibration, and Gamepad API fallback.
 * Decoupled from WebGL2 rendering and editor UI.
 */
import { Signal } from '../core/signal';
import {
  createDefaultCalibrationConfig,
  parseCalibrationConfig,
  resolveCalibrationProfile,
  serializeCalibrationConfig,
  type SwitchCalibrationConfig,
  type SwitchCalibrationProfile,
} from './switch-calibration';
import { getBrowserGamepads, mapGamepadToCanonical } from './switch-gamepad-fallback';
import {
  mapDualToCanonical,
  mapProToCanonical,
  mapSingleLeftToCanonical,
  mapSingleRightToCanonical,
  mapVerticalLeftToCanonical,
  mapVerticalRightToCanonical,
} from './switch-mapper';
import {
  createEmptyControllerState,
  resetControllerState,
  type CanonicalControllerState,
  type GamepadLike,
  type HidLike,
  type SingleJoyConOrientation,
  type SlotTransportPreference,
  type SwitchDeviceInfo,
  type SwitchDeviceKind,
  type SwitchGripMode,
  type SwitchSlotInfo,
} from './switch-types';
import { SwitchWebHidTransport } from './switch-webhid-transport';

/** Options for SwitchControllerManager. */
export interface SwitchControllerManagerOptions {
  /** Maximum number of player slots (defaults to 4). */
  maxSlots?: number;
  /** Automatically assign newly connected WebHID devices to free slots (defaults to true). */
  autoAssign?: boolean;
  /** Initial project calibration configuration. */
  calibration?: SwitchCalibrationConfig;
  /** Optional WebHID implementation override (for testing). */
  hid?: HidLike | null;
  /** Optional secure-context check override (for testing). */
  isSecureContext?: () => boolean;
  /** Optional Gamepad API provider override (for testing). */
  getGamepads?: () => ReadonlyArray<GamepadLike | null>;
}

/** Options when switching a slot between dual and single grip modes in runtime. */
export interface GripSwitchOptions {
  /** Specific complementary Joy-Con device ID to pair when switching to `dual`. */
  partnerDeviceId?: string;
  /** Target slot for the detached Joy-Con R when splitting `dual` into `single`. */
  secondSlotIndex?: number;
}

type SlotAssignment =
  | { mode: 'pro'; deviceId: string }
  | { mode: 'dual'; leftDeviceId: string; rightDeviceId: string }
  | { mode: 'single-l'; deviceId: string }
  | { mode: 'single-r'; deviceId: string }
  | { mode: 'vertical-l'; deviceId: string }
  | { mode: 'vertical-r'; deviceId: string };

interface InternalSlot {
  slotIndex: number;
  state: CanonicalControllerState;
  transportPreference: SlotTransportPreference;
  gamepadIndex: number | null;
  assignment: SlotAssignment | null;
  cachedProfile: SwitchCalibrationProfile;
}

/**
 * Manages Nintendo Switch controller slots, runtime dual/single switching,
 * player indicator LEDs, project calibration, and per-slot Gamepad API fallback.
 */
export class SwitchControllerManager {
  /** Underlying WebHID transport instance. */
  public readonly transport: SwitchWebHidTransport;
  /** Emitted when a WebHID Switch device connects. */
  public readonly onDeviceConnected = new Signal<SwitchDeviceInfo>();
  /** Emitted when a WebHID Switch device disconnects. */
  public readonly onDeviceDisconnected = new Signal<SwitchDeviceInfo>();
  /** Emitted when a slot assignment, grip mode, or transport preference changes. */
  public readonly onSlotChanged = new Signal<SwitchSlotInfo>();

  private readonly maxSlots: number;
  private readonly autoAssign: boolean;
  private readonly getGamepads: () => ReadonlyArray<GamepadLike | null>;
  private readonly slots: InternalSlot[] = [];
  private readonly unsubscribers: Array<() => void> = [];
  private calibration: SwitchCalibrationConfig;

  constructor(options: SwitchControllerManagerOptions = {}) {
    this.maxSlots = Math.max(1, options.maxSlots ?? 4);
    this.autoAssign = options.autoAssign ?? true;
    this.getGamepads = options.getGamepads ?? getBrowserGamepads;
    this.calibration = options.calibration
      ? parseCalibrationConfig(options.calibration as unknown as Record<string, unknown>)
      : createDefaultCalibrationConfig();

    this.transport = new SwitchWebHidTransport({
      hid: options.hid,
      isSecureContext: options.isSecureContext,
    });

    for (let i = 0; i < this.maxSlots; i++) {
      this.slots.push({
        slotIndex: i,
        state: createEmptyControllerState(i),
        transportPreference: 'auto',
        gamepadIndex: null,
        assignment: null,
        cachedProfile: resolveCalibrationProfile(this.calibration, { slotIndex: i }),
      });
    }

    this.unsubscribers.push(
      this.transport.onDeviceConnected.on((info) => this.handleDeviceConnected(info)),
      this.transport.onDeviceDisconnected.on((info) => this.handleDeviceDisconnected(info)),
    );
  }

  /** Number of configured player slots. */
  public get slotCount(): number {
    return this.maxSlots;
  }

  /** Whether WebHID is supported in the current runtime. */
  public get webHidSupported(): boolean {
    return this.transport.supported;
  }

  /** Whether the runtime is in a secure context required by WebHID. */
  public get secureContext(): boolean {
    return this.transport.secureContext;
  }

  /** Prompts the user to pair Nintendo Switch controllers via WebHID (requires user gesture). */
  public requestDevices(): Promise<SwitchDeviceInfo[]> {
    return this.transport.requestDevices();
  }

  /** Reconnects previously authorized WebHID controllers without showing a picker. */
  public connectAuthorizedDevices(): Promise<SwitchDeviceInfo[]> {
    return this.transport.connectAuthorizedDevices();
  }

  /** Lists all currently connected WebHID Switch controllers. */
  public getConnectedDevices(): SwitchDeviceInfo[] {
    return this.transport.getConnectedDevices();
  }

  /** Replaces the active project calibration configuration and refreshes cached slot profiles. */
  public setCalibration(config: SwitchCalibrationConfig): void {
    this.calibration = parseCalibrationConfig(config as unknown as Record<string, unknown>);
    this.refreshAllCalibrationProfiles();
  }

  /** Loads calibration settings from a project JSON string. */
  public loadCalibrationJson(json: string): SwitchCalibrationConfig {
    this.calibration = parseCalibrationConfig(json);
    this.refreshAllCalibrationProfiles();
    return this.calibration;
  }

  /** Serializes the current calibration settings to a formatted JSON string. */
  public exportCalibrationJson(): string {
    return serializeCalibrationConfig(this.calibration);
  }

  /** Returns the current calibration configuration. */
  public getCalibration(): SwitchCalibrationConfig {
    return this.calibration;
  }

  /**
   * Configures transport preference for a specific slot (`auto`, `webhid`, or `gamepad`).
   * Optionally pins a specific Gamepad API index for fallback reading.
   */
  public setSlotTransport(
    slotIndex: number,
    preference: SlotTransportPreference,
    gamepadIndex?: number | null,
  ): void {
    const slot = this.getSlotOrThrow(slotIndex);
    slot.transportPreference = preference;
    if (gamepadIndex !== undefined) {
      slot.gamepadIndex = gamepadIndex;
    }
    this.onSlotChanged.emit(this.buildSlotInfo(slot));
  }

  /** Assigns a Pro Controller to a player slot and updates its player LEDs. */
  public assignPro(slotIndex: number, deviceId: string): boolean {
    const slot = this.getSlotOrThrow(slotIndex);
    const info = this.transport.getDeviceInfo(deviceId);
    if (!info || info.kind !== 'pro') return false;

    this.detachDeviceFromOtherSlots(deviceId, slotIndex);
    this.clearLightsForReplacedDevices(slot, [deviceId]);

    slot.assignment = { mode: 'pro', deviceId };
    this.refreshSlotCalibration(slot);
    void this.transport.setPlayerLights(deviceId, slotIndex);
    this.onSlotChanged.emit(this.buildSlotInfo(slot));
    return true;
  }

  /** Assigns a Joy-Con L + Joy-Con R pair to a single player slot in `dual` mode and syncs LEDs. */
  public assignDual(slotIndex: number, leftDeviceId: string, rightDeviceId: string): boolean {
    const slot = this.getSlotOrThrow(slotIndex);
    const leftInfo = this.transport.getDeviceInfo(leftDeviceId);
    const rightInfo = this.transport.getDeviceInfo(rightDeviceId);
    if (!leftInfo || leftInfo.kind !== 'joycon-l') return false;
    if (!rightInfo || rightInfo.kind !== 'joycon-r') return false;

    this.detachDeviceFromOtherSlots(leftDeviceId, slotIndex);
    this.detachDeviceFromOtherSlots(rightDeviceId, slotIndex);
    this.clearLightsForReplacedDevices(slot, [leftDeviceId, rightDeviceId]);

    slot.assignment = { mode: 'dual', leftDeviceId, rightDeviceId };
    this.refreshSlotCalibration(slot);
    void this.transport.setPlayerLights(leftDeviceId, slotIndex);
    void this.transport.setPlayerLights(rightDeviceId, slotIndex);
    this.onSlotChanged.emit(this.buildSlotInfo(slot));
    return true;
  }

  /**
   * Assigns a single Joy-Con (L or R) to a player slot in horizontal (`single-l`/`single-r`)
   * or vertical (`vertical-l`/`vertical-r`) mode and updates its LEDs.
   */
  public assignSingle(
    slotIndex: number,
    deviceId: string,
    orientation: SingleJoyConOrientation = 'horizontal',
  ): boolean {
    const slot = this.getSlotOrThrow(slotIndex);
    const info = this.transport.getDeviceInfo(deviceId);
    if (!info || (info.kind !== 'joycon-l' && info.kind !== 'joycon-r')) return false;

    this.detachDeviceFromOtherSlots(deviceId, slotIndex);
    this.clearLightsForReplacedDevices(slot, [deviceId]);

    const mode = orientation === 'vertical'
      ? (info.kind === 'joycon-l' ? 'vertical-l' : 'vertical-r')
      : (info.kind === 'joycon-l' ? 'single-l' : 'single-r');

    slot.assignment = { mode, deviceId };
    this.refreshSlotCalibration(slot);
    void this.transport.setPlayerLights(deviceId, slotIndex);
    this.onSlotChanged.emit(this.buildSlotInfo(slot));
    return true;
  }

  /**
   * Switches a slot between combined (`dual`), horizontal standalone (`single`),
   * and upright standalone (`vertical`) modes in runtime without restarting the engine,
   * updating controller LEDs accordingly.
   */
  public setSlotGripMode(
    slotIndex: number,
    targetMode: 'dual' | 'single' | 'vertical',
    options: GripSwitchOptions = {},
  ): boolean {
    const slot = this.getSlotOrThrow(slotIndex);
    const current = slot.assignment;
    if (!current || current.mode === 'pro') return false;

    if (targetMode === 'single' || targetMode === 'vertical') {
      const orientation: SingleJoyConOrientation = targetMode === 'vertical' ? 'vertical' : 'horizontal';

      if (current.mode === 'dual') {
        // Split dual (L + R): keep L in current slot, move R to a target/free slot if available
        const { leftDeviceId, rightDeviceId } = current;
        slot.assignment = {
          mode: orientation === 'vertical' ? 'vertical-l' : 'single-l',
          deviceId: leftDeviceId,
        };
        this.refreshSlotCalibration(slot);
        void this.transport.setPlayerLights(leftDeviceId, slotIndex);
        this.onSlotChanged.emit(this.buildSlotInfo(slot));

        const targetSecond = options.secondSlotIndex !== undefined
          ? options.secondSlotIndex
          : this.findFirstFreeSlotIndex(slotIndex);

        if (targetSecond !== -1 && targetSecond !== slotIndex && targetSecond >= 0 && targetSecond < this.maxSlots) {
          this.assignSingle(targetSecond, rightDeviceId, orientation);
        } else {
          void this.transport.setPlayerLights(rightDeviceId, -1);
        }
        return true;
      }

      const isLeft = current.mode === 'single-l' || current.mode === 'vertical-l';
      const nextMode = orientation === 'vertical'
        ? (isLeft ? 'vertical-l' : 'vertical-r')
        : (isLeft ? 'single-l' : 'single-r');

      if (current.mode === nextMode) return true;
      slot.assignment = { mode: nextMode, deviceId: current.deviceId };
      this.refreshSlotCalibration(slot);
      void this.transport.setPlayerLights(current.deviceId, slotIndex);
      this.onSlotChanged.emit(this.buildSlotInfo(slot));
      return true;
    }

    // targetMode === 'dual'
    if (current.mode === 'dual') return true;

    const isLeft = current.mode === 'single-l' || current.mode === 'vertical-l';
    const neededKind: SwitchDeviceKind = isLeft ? 'joycon-r' : 'joycon-l';
    const partnerId = options.partnerDeviceId ?? this.findComplementaryJoyCon(neededKind, current.deviceId);
    if (!partnerId) return false;

    const partnerInfo = this.transport.getDeviceInfo(partnerId);
    if (!partnerInfo || partnerInfo.kind !== neededKind) return false;

    const leftId = isLeft ? current.deviceId : partnerId;
    const rightId = isLeft ? partnerId : current.deviceId;
    return this.assignDual(slotIndex, leftId, rightId);
  }

  /** Unassigns a player slot, clears its canonical state, and turns off its controller LEDs. */
  public unassignSlot(slotIndex: number): void {
    const slot = this.getSlotOrThrow(slotIndex);
    const prevIds = this.getAssignmentDeviceIds(slot.assignment);
    slot.assignment = null;
    resetControllerState(slot.state);
    this.refreshSlotCalibration(slot);

    for (const id of prevIds) {
      void this.transport.setPlayerLights(id, -1);
    }
    this.onSlotChanged.emit(this.buildSlotInfo(slot));
  }

  /**
   * Returns the pre-allocated canonical state for a player slot.
   * Call `update()` once per frame to refresh states from WebHID buffers or Gamepad API.
   */
  public getSlotState(slotIndex: number): Readonly<CanonicalControllerState> {
    return this.getSlotOrThrow(slotIndex).state;
  }

  /** Returns slot assignment and telemetry metadata (intended for pairing/editor UI). */
  public getSlotInfo(slotIndex: number): SwitchSlotInfo {
    return this.buildSlotInfo(this.getSlotOrThrow(slotIndex));
  }

  /** Returns metadata for all slots. */
  public getAllSlots(): SwitchSlotInfo[] {
    return this.slots.map((slot) => this.buildSlotInfo(slot));
  }

  /**
   * Synchronizes all player slot states from pre-parsed WebHID buffers and/or Gamepad API fallback.
   * Designed for zero allocations in the frame loop.
   */
  public update(): void {
    let gamepads: ReadonlyArray<GamepadLike | null> | null = null;

    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];

      if (slot.transportPreference !== 'gamepad' && this.updateSlotFromWebHid(slot)) {
        continue;
      }

      if (slot.transportPreference !== 'webhid') {
        if (gamepads === null) {
          gamepads = this.getGamepads();
        }
        const gpIndex = slot.gamepadIndex ?? slot.slotIndex;
        const gamepad = gpIndex >= 0 && gpIndex < gamepads.length ? gamepads[gpIndex] : null;
        if (gamepad && gamepad.connected) {
          mapGamepadToCanonical(gamepad, slot.cachedProfile, slot.state);
          slot.state.slotIndex = slot.slotIndex;
          continue;
        }
      }

      resetControllerState(slot.state);
      slot.state.slotIndex = slot.slotIndex;
    }
  }

  /** Cleans up listeners and releases underlying transport resources. */
  public dispose(): void {
    for (const off of this.unsubscribers) off();
    this.unsubscribers.length = 0;
    this.transport.dispose();
    this.onDeviceConnected.clear();
    this.onDeviceDisconnected.clear();
    this.onSlotChanged.clear();
  }

  private updateSlotFromWebHid(slot: InternalSlot): boolean {
    const assignment = slot.assignment;
    if (!assignment) return false;

    if (assignment.mode === 'pro') {
      const raw = this.transport.getRawState(assignment.deviceId);
      if (!raw) return false;
      mapProToCanonical(raw, slot.cachedProfile, slot.state);
      slot.state.slotIndex = slot.slotIndex;
      return true;
    }

    if (assignment.mode === 'dual') {
      const leftRaw = this.transport.getRawState(assignment.leftDeviceId);
      const rightRaw = this.transport.getRawState(assignment.rightDeviceId);
      if (!leftRaw || !rightRaw) return false;
      mapDualToCanonical(leftRaw, rightRaw, slot.cachedProfile, slot.state);
      slot.state.slotIndex = slot.slotIndex;
      return true;
    }

    const raw = this.transport.getRawState(assignment.deviceId);
    if (!raw) return false;
    if (assignment.mode === 'single-l') {
      mapSingleLeftToCanonical(raw, slot.cachedProfile, slot.state);
    } else if (assignment.mode === 'single-r') {
      mapSingleRightToCanonical(raw, slot.cachedProfile, slot.state);
    } else if (assignment.mode === 'vertical-l') {
      mapVerticalLeftToCanonical(raw, slot.cachedProfile, slot.state);
    } else {
      mapVerticalRightToCanonical(raw, slot.cachedProfile, slot.state);
    }
    slot.state.slotIndex = slot.slotIndex;
    return true;
  }

  private handleDeviceConnected(info: SwitchDeviceInfo): void {
    // Re-sync player LEDs if this device is already assigned to a slot (e.g. Bluetooth wake-up)
    const existingSlot = this.findSlotByDeviceId(info.id);
    if (existingSlot) {
      void this.transport.setPlayerLights(info.id, existingSlot.slotIndex);
      this.onDeviceConnected.emit(info);
      this.onSlotChanged.emit(this.buildSlotInfo(existingSlot));
      return;
    }

    this.onDeviceConnected.emit(info);

    if (!this.autoAssign) return;

    const freeIndex = this.findFirstFreeSlotIndex(-1);
    if (freeIndex === -1) return;

    if (info.kind === 'pro') {
      this.assignPro(freeIndex, info.id);
    } else {
      this.assignSingle(freeIndex, info.id);
    }
  }

  private handleDeviceDisconnected(info: SwitchDeviceInfo): void {
    const slot = this.findSlotByDeviceId(info.id);
    if (slot) {
      resetControllerState(slot.state);
      slot.state.slotIndex = slot.slotIndex;
      this.onSlotChanged.emit(this.buildSlotInfo(slot));
    }
    this.onDeviceDisconnected.emit(info);
  }

  private findComplementaryJoyCon(neededKind: SwitchDeviceKind, excludeDeviceId: string): string | null {
    const connected = this.transport.getConnectedDevices();
    // Prefer an unassigned connected Joy-Con first
    for (const dev of connected) {
      if (dev.id !== excludeDeviceId && dev.kind === neededKind && !this.findSlotByDeviceId(dev.id)) {
        return dev.id;
      }
    }
    // Otherwise allow pairing with a Joy-Con currently in a standalone single/vertical slot
    for (const dev of connected) {
      if (dev.id !== excludeDeviceId && dev.kind === neededKind) {
        const owner = this.findSlotByDeviceId(dev.id);
        if (
          !owner ||
          owner.assignment?.mode === 'single-l' ||
          owner.assignment?.mode === 'single-r' ||
          owner.assignment?.mode === 'vertical-l' ||
          owner.assignment?.mode === 'vertical-r'
        ) {
          return dev.id;
        }
      }
    }
    return null;
  }

  private detachDeviceFromOtherSlots(deviceId: string, keepSlotIndex: number): void {
    for (const slot of this.slots) {
      if (slot.slotIndex === keepSlotIndex || !slot.assignment) continue;
      const a = slot.assignment;
      if (a.mode === 'dual') {
        if (a.leftDeviceId === deviceId) {
          slot.assignment = { mode: 'single-r', deviceId: a.rightDeviceId };
          this.refreshSlotCalibration(slot);
          this.onSlotChanged.emit(this.buildSlotInfo(slot));
        } else if (a.rightDeviceId === deviceId) {
          slot.assignment = { mode: 'single-l', deviceId: a.leftDeviceId };
          this.refreshSlotCalibration(slot);
          this.onSlotChanged.emit(this.buildSlotInfo(slot));
        }
      } else if (a.deviceId === deviceId) {
        slot.assignment = null;
        resetControllerState(slot.state);
        this.refreshSlotCalibration(slot);
        this.onSlotChanged.emit(this.buildSlotInfo(slot));
      }
    }
  }

  private clearLightsForReplacedDevices(slot: InternalSlot, nextDeviceIds: string[]): void {
    const prevIds = this.getAssignmentDeviceIds(slot.assignment);
    for (const id of prevIds) {
      if (!nextDeviceIds.includes(id)) {
        void this.transport.setPlayerLights(id, -1);
      }
    }
  }

  private findSlotByDeviceId(deviceId: string): InternalSlot | null {
    for (const slot of this.slots) {
      const a = slot.assignment;
      if (!a) continue;
      if (a.mode === 'dual') {
        if (a.leftDeviceId === deviceId || a.rightDeviceId === deviceId) return slot;
      } else if (a.deviceId === deviceId) {
        return slot;
      }
    }
    return null;
  }

  private findFirstFreeSlotIndex(excludeSlotIndex: number): number {
    for (const slot of this.slots) {
      if (slot.slotIndex !== excludeSlotIndex && slot.assignment === null) {
        return slot.slotIndex;
      }
    }
    return -1;
  }

  private getAssignmentDeviceIds(assignment: SlotAssignment | null): string[] {
    if (!assignment) return [];
    if (assignment.mode === 'dual') return [assignment.leftDeviceId, assignment.rightDeviceId];
    return [assignment.deviceId];
  }

  private refreshAllCalibrationProfiles(): void {
    for (const slot of this.slots) {
      this.refreshSlotCalibration(slot);
    }
  }

  private refreshSlotCalibration(slot: InternalSlot): void {
    const a = slot.assignment;
    let deviceId: string | undefined;
    let deviceKind: SwitchDeviceKind | undefined;

    if (a) {
      if (a.mode === 'pro') {
        deviceId = a.deviceId;
        deviceKind = 'pro';
      } else if (a.mode === 'single-l' || a.mode === 'vertical-l') {
        deviceId = a.deviceId;
        deviceKind = 'joycon-l';
      } else if (a.mode === 'single-r' || a.mode === 'vertical-r') {
        deviceId = a.deviceId;
        deviceKind = 'joycon-r';
      } else {
        deviceId = a.leftDeviceId;
        deviceKind = 'joycon-l';
      }
    }

    slot.cachedProfile = resolveCalibrationProfile(this.calibration, {
      deviceId,
      deviceKind,
      slotIndex: slot.slotIndex,
    });
  }

  private buildSlotInfo(slot: InternalSlot): SwitchSlotInfo {
    const activeGrip: SwitchGripMode = slot.assignment ? slot.assignment.mode : slot.state.activeGrip;
    return {
      slotIndex: slot.slotIndex,
      connected: slot.state.connected,
      transport: slot.state.transport,
      transportPreference: slot.transportPreference,
      activeGrip,
      deviceIds: this.getAssignmentDeviceIds(slot.assignment),
      gamepadIndex: slot.gamepadIndex,
    };
  }

  private getSlotOrThrow(slotIndex: number): InternalSlot {
    if (slotIndex < 0 || slotIndex >= this.slots.length) {
      throw new RangeError(`Slot index ${slotIndex} out of bounds (0..${this.slots.length - 1}).`);
    }
    return this.slots[slotIndex];
  }
}
