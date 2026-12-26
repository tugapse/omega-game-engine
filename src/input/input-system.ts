/**
 * @fileoverview Static unified Input facade for Omega Engine.
 * Abstracts physical input devices (keyboard, mouse, WebHID Switch, Gamepad API)
 * behind logical actions grouped into activatable Action Maps, with per-slot multiplayer support.
 */
import { InputFrame } from '../core/input';
import {
  evaluateAxisBindings,
  evaluateButtonBindings,
  evaluateVector2Bindings,
} from './input-action-evaluator';
import type {
  InputActionDefinition,
  InputMapConfig,
} from './input-actions-types';
import {
  parseInputMapConfig,
  serializeInputMapConfig,
} from './input-map-serializer';
import {
  SwitchControllerManager,
  type GripSwitchOptions,
  type SwitchControllerManagerOptions,
} from './switch-controller-manager';
import type { SwitchRumbleParams } from './switch-rumble';
import type {
  CanonicalControllerState,
  ControllerMotionState,
  DefaultJoyConMode,
  StickAxes,
  SwitchDeviceInfo,
  SwitchSlotInfo,
} from './switch-types';

interface SlotButtonRuntime {
  down: boolean;
  pressed: boolean;
  released: boolean;
}

interface ActionRuntime {
  definition: InputActionDefinition;
  buttons: SlotButtonRuntime[];
  axes: number[];
  vectors: StickAxes[];
}

interface ActionMapRuntime {
  name: string;
  enabled: boolean;
  actions: Map<string, ActionRuntime>;
}

const ZERO_VEC2: Readonly<StickAxes> = Object.freeze({ x: 0, y: 0 });

/**
 * Static unified input system for Omega Engine.
 *
 * Gameplay code queries logical actions without caring whether they come from
 * keyboard, mouse, Xbox/standard Gamepad API, or Nintendo Switch WebHID controllers:
 *
 * ```ts
 * if (Input.isActionPressed('jump')) player.jump();
 * const move = Input.getVector2('move');
 * if (Input.isActionPressed('swing', 1)) player2.swing();
 * ```
 */
export class Input {
  private static _controllers: SwitchControllerManager | null = null;
  private static _keyboardSlot = 0;
  private static readonly _maps = new Map<string, ActionMapRuntime>();

  /**
   * Shared Nintendo Switch + Gamepad API controller manager.
   * Created lazily with default options (4 player slots, auto-assign enabled).
   */
  public static get controllers(): SwitchControllerManager {
    if (!this._controllers) {
      this._controllers = new SwitchControllerManager();
    }
    return this._controllers;
  }

  /**
   * Replaces and configures the shared controller manager (e.g. custom maxSlots or test mocks).
   * Disposes any previous manager instance.
   */
  public static configureControllers(options: SwitchControllerManagerOptions = {}): SwitchControllerManager {
    this._controllers?.dispose();
    this._controllers = new SwitchControllerManager(options);
    // Resize existing action runtime buffers to match new slot count
    for (const map of this._maps.values()) {
      for (const action of map.actions.values()) {
        this.ensureSlotCapacity(action, this._controllers.slotCount);
      }
    }
    return this._controllers;
  }

  /** Default player slot that receives keyboard and mouse bindings without an explicit `slot`. */
  public static get keyboardSlot(): number {
    return this._keyboardSlot;
  }

  /** Sets which player slot receives keyboard and mouse bindings by default. */
  public static setKeyboardSlot(slotIndex: number): void {
    this._keyboardSlot = Math.max(0, Math.floor(slotIndex));
  }

  /** Default grip mode applied when Joy-Cons connect automatically. */
  public static get defaultJoyConMode(): DefaultJoyConMode {
    return this.controllers.getDefaultJoyConMode();
  }

  /** Sets the default grip mode for newly connected Joy-Cons ('horizontal' | 'vertical' | 'dual'). */
  public static setDefaultJoyConMode(mode: DefaultJoyConMode): void {
    this.controllers.setDefaultJoyConMode(mode);
  }

  /** Prompts the user to pair Nintendo Switch controllers via WebHID (requires a user gesture). */
  public static pairControllers(): Promise<SwitchDeviceInfo[]> {
    return this.controllers.requestDevices();
  }

  /** Reconnects previously authorized WebHID Switch controllers without showing a picker. */
  public static reconnectControllers(): Promise<SwitchDeviceInfo[]> {
    return this.controllers.connectAuthorizedDevices();
  }

  /** Switches a player slot between 'dual', 'single' (horizontal), and 'vertical' in runtime. */
  public static setSlotGripMode(
    slotIndex: number,
    targetMode: 'dual' | 'single' | 'vertical',
    options?: GripSwitchOptions,
  ): boolean {
    return this.controllers.setSlotGripMode(slotIndex, targetMode, options);
  }

  /** Returns slot assignment and grip telemetry metadata for all player slots. */
  public static getSlots(): SwitchSlotInfo[] {
    return this.controllers.getAllSlots();
  }

  /** Defines or replaces a named Action Map (e.g. 'gameplay', 'ui'). */
  public static defineMap(
    mapName: string,
    actions: ReadonlyArray<InputActionDefinition>,
    enabled = true,
  ): void {
    const slotCount = this.controllers.slotCount;
    const actionMap = new Map<string, ActionRuntime>();
    for (const def of actions) {
      actionMap.set(def.name, this.createActionRuntime(def, slotCount));
    }
    this._maps.set(mapName, { name: mapName, enabled, actions: actionMap });
  }

  /** Adds or replaces a single action inside a named Action Map (creates the map if missing). */
  public static defineAction(action: InputActionDefinition, mapName = 'default'): void {
    let map = this._maps.get(mapName);
    if (!map) {
      map = { name: mapName, enabled: true, actions: new Map() };
      this._maps.set(mapName, map);
    }
    map.actions.set(action.name, this.createActionRuntime(action, this.controllers.slotCount));
  }

  /** Removes an action from a specific map (or from all maps when `mapName` is omitted). */
  public static removeAction(actionName: string, mapName?: string): void {
    if (mapName !== undefined) {
      this._maps.get(mapName)?.actions.delete(actionName);
      return;
    }
    for (const map of this._maps.values()) {
      map.actions.delete(actionName);
    }
  }

  /** Clears all registered Action Maps. */
  public static clearMaps(): void {
    this._maps.clear();
  }

  /** Loads an InputMapConfig (replaces existing maps and optionally applies controller calibration). */
  public static loadMap(config: InputMapConfig): void {
    const parsed = parseInputMapConfig(config as unknown as Record<string, unknown>);
    this._maps.clear();
    if (parsed.keyboardSlot !== undefined) {
      this._keyboardSlot = parsed.keyboardSlot;
    }
    if (parsed.defaultJoyConMode !== undefined) {
      this.controllers.setDefaultJoyConMode(parsed.defaultJoyConMode);
    }
    for (const [mapName, mapConfig] of Object.entries(parsed.maps)) {
      this.defineMap(mapName, mapConfig.actions, mapConfig.enabled !== false);
    }
    if (parsed.calibration) {
      this.controllers.setCalibration(parsed.calibration);
    }
  }

  /** Loads an InputMapConfig from a project JSON string. */
  public static loadMapJson(json: string): InputMapConfig {
    const parsed = parseInputMapConfig(json);
    this.loadMap(parsed);
    return parsed;
  }

  /** Returns the current configuration as a serializable InputMapConfig object. */
  public static getMapConfig(): InputMapConfig {
    const maps: InputMapConfig['maps'] = {};
    for (const [name, runtime] of this._maps.entries()) {
      const actions: InputActionDefinition[] = [];
      for (const a of runtime.actions.values()) {
        actions.push(a.definition);
      }
      maps[name] = { enabled: runtime.enabled, actions };
    }
    return {
      version: 1,
      keyboardSlot: this._keyboardSlot,
      defaultJoyConMode: this.controllers.getDefaultJoyConMode(),
      maps,
      calibration: this.controllers.getCalibration(),
    };
  }

  /** Exports the current Action Maps and controller calibration as formatted JSON. */
  public static exportMapJson(): string {
    return serializeInputMapConfig(this.getMapConfig());
  }

  /** Enables a named Action Map so its actions are evaluated on update. */
  public static enableMap(mapName: string): void {
    const map = this._maps.get(mapName);
    if (map) map.enabled = true;
  }

  /** Disables a named Action Map and resets its runtime states so nothing stays stuck. */
  public static disableMap(mapName: string): void {
    const map = this._maps.get(mapName);
    if (!map) return;
    map.enabled = false;
    this.resetMapRuntime(map);
  }

  /** Enables only the specified Action Map and disables all other maps. */
  public static setActiveMap(mapName: string): void {
    for (const [name, map] of this._maps.entries()) {
      if (name === mapName) {
        map.enabled = true;
      } else {
        map.enabled = false;
        this.resetMapRuntime(map);
      }
    }
  }

  /** Returns true if the named Action Map exists and is currently enabled. */
  public static isMapEnabled(mapName: string): boolean {
    return this._maps.get(mapName)?.enabled === true;
  }

  /** Returns the names of all currently enabled Action Maps. */
  public static getActiveMaps(): string[] {
    const active: string[] = [];
    for (const map of this._maps.values()) {
      if (map.enabled) active.push(map.name);
    }
    return active;
  }

  /**
   * Updates connected controllers and evaluates all enabled Action Maps for every slot.
   * Called automatically by `Engine.update()` when `engine.autoUpdateInput` is true.
   */
  public static update(): void {
    const controllers = this.controllers;
    controllers.update();

    const slotCount = controllers.slotCount;
    for (const map of this._maps.values()) {
      if (!map.enabled) continue;

      for (const action of map.actions.values()) {
        this.ensureSlotCapacity(action, slotCount);
        const def = action.definition;

        for (let slot = 0; slot < slotCount; slot++) {
          const controllerState = controllers.getSlotState(slot);

          if (def.type === 'button') {
            const rt = action.buttons[slot];
            const prevDown = rt.down;
            const nowDown = evaluateButtonBindings(def.bindings, slot, this._keyboardSlot, controllerState);
            rt.down = nowDown;
            rt.pressed = nowDown && !prevDown;
            rt.released = !nowDown && prevDown;
          } else if (def.type === 'axis') {
            action.axes[slot] = evaluateAxisBindings(def.bindings, slot, this._keyboardSlot, controllerState);
          } else {
            evaluateVector2Bindings(def.bindings, slot, this._keyboardSlot, controllerState, action.vectors[slot]);
          }
        }
      }
    }
  }

  /** Clears transient per-frame mouse deltas and keyboard press/release flags. */
  public static endFrame(): void {
    InputFrame.clear();
  }

  /** Returns true while a button action is held down for the given slot (default 0). */
  public static isActionDown(name: string, slot = 0): boolean {
    const action = this.findActiveAction(name, 'button');
    if (!action || slot < 0 || slot >= action.buttons.length) return false;
    return action.buttons[slot].down;
  }

  /** Returns true on the single frame a button action transitioned from up to down. */
  public static isActionPressed(name: string, slot = 0): boolean {
    const action = this.findActiveAction(name, 'button');
    if (!action || slot < 0 || slot >= action.buttons.length) return false;
    return action.buttons[slot].pressed;
  }

  /** Returns true on the single frame a button action transitioned from down to up. */
  public static isActionReleased(name: string, slot = 0): boolean {
    const action = this.findActiveAction(name, 'button');
    if (!action || slot < 0 || slot >= action.buttons.length) return false;
    return action.buttons[slot].released;
  }

  /** Returns the current 1D value of an axis action (or 0/1 for a button action). */
  public static getAxis(name: string, slot = 0): number {
    const axisAction = this.findActiveAction(name, 'axis');
    if (axisAction && slot >= 0 && slot < axisAction.axes.length) {
      return axisAction.axes[slot];
    }
    const buttonAction = this.findActiveAction(name, 'button');
    if (buttonAction && slot >= 0 && slot < buttonAction.buttons.length) {
      return buttonAction.buttons[slot].down ? 1 : 0;
    }
    return 0;
  }

  /** Returns the current 2D vector (X-right, Y-down) of a vector2 action without allocating. */
  public static getVector2(name: string, slot = 0): Readonly<StickAxes> {
    const action = this.findActiveAction(name, 'vector2');
    if (!action || slot < 0 || slot >= action.vectors.length) return ZERO_VEC2;
    return action.vectors[slot];
  }

  /** Direct access to the canonical controller state of a player slot. */
  public static getController(slot = 0): Readonly<CanonicalControllerState> {
    return this.controllers.getSlotState(slot);
  }

  /** Direct access to the 6-axis IMU motion state (accel in G, gyro in deg/s) of a player slot. */
  public static getMotion(slot = 0): Readonly<ControllerMotionState> {
    return this.controllers.getSlotState(slot).motion;
  }

  /** Triggers HD Rumble (or Gamepad API fallback rumble) on a player slot. */
  public static rumble(slot: number, params: SwitchRumbleParams): Promise<boolean> {
    return this.controllers.rumbleSlot(slot, params);
  }

  /** Stops any active vibration on a player slot. */
  public static stopRumble(slot: number): Promise<boolean> {
    return this.controllers.stopRumble(slot);
  }

  /** Resets all maps, keyboard slot, and disposes the controller manager (primarily for tests). */
  public static reset(): void {
    this._maps.clear();
    this._keyboardSlot = 0;
    this._controllers?.dispose();
    this._controllers = null;
  }

  private static findActiveAction(
    name: string,
    expectedType: InputActionDefinition['type'],
  ): ActionRuntime | null {
    const slash = name.indexOf('/');
    if (slash !== -1) {
      const mapName = name.slice(0, slash);
      const actionName = name.slice(slash + 1);
      const map = this._maps.get(mapName);
      if (!map || !map.enabled) return null;
      const action = map.actions.get(actionName);
      return action && action.definition.type === expectedType ? action : null;
    }

    for (const map of this._maps.values()) {
      if (!map.enabled) continue;
      const action = map.actions.get(name);
      if (action && action.definition.type === expectedType) return action;
    }
    return null;
  }

  private static createActionRuntime(
    definition: InputActionDefinition,
    slotCount: number,
  ): ActionRuntime {
    const runtime: ActionRuntime = {
      definition,
      buttons: [],
      axes: [],
      vectors: [],
    };
    this.ensureSlotCapacity(runtime, slotCount);
    return runtime;
  }

  private static ensureSlotCapacity(action: ActionRuntime, slotCount: number): void {
    while (action.buttons.length < slotCount) {
      action.buttons.push({ down: false, pressed: false, released: false });
    }
    while (action.axes.length < slotCount) {
      action.axes.push(0);
    }
    while (action.vectors.length < slotCount) {
      action.vectors.push({ x: 0, y: 0 });
    }
  }

  private static resetMapRuntime(map: ActionMapRuntime): void {
    for (const action of map.actions.values()) {
      for (let i = 0; i < action.buttons.length; i++) {
        action.buttons[i].down = false;
        action.buttons[i].pressed = false;
        action.buttons[i].released = false;
      }
      for (let i = 0; i < action.axes.length; i++) {
        action.axes[i] = 0;
      }
      for (let i = 0; i < action.vectors.length; i++) {
        action.vectors[i].x = 0;
        action.vectors[i].y = 0;
      }
    }
  }
}
