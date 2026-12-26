/**
 * @fileoverview JSON parser, serializer, and default preset for InputMapConfig.
 */
import { parseCalibrationConfig } from './switch-calibration';
import type {
  AxisBinding,
  ButtonBinding,
  InputActionDefinition,
  InputActionMapConfig,
  InputMapConfig,
  Vector2Binding,
} from './input-actions-types';

/** Creates a ready-to-use default input map with 'gameplay' (enabled) and 'ui' (disabled) contexts. */
export function createDefaultInputMap(): InputMapConfig {
  return {
    version: 1,
    keyboardSlot: 0,
    defaultJoyConMode: 'horizontal',
    maps: {
      gameplay: {
        enabled: true,
        actions: [
          {
            name: 'move',
            type: 'vector2',
            bindings: [
              { device: 'keyboard', up: 'w', down: 's', left: 'a', right: 'd' },
              { device: 'keyboard', up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright' },
              { device: 'controller', stick: 'leftStick' },
              { device: 'controller', dpad: true },
            ],
          },
          {
            name: 'look',
            type: 'vector2',
            bindings: [
              { device: 'mouse', delta: true, sensitivity: 0.01 },
              { device: 'controller', stick: 'rightStick' },
            ],
          },
          {
            name: 'jump',
            type: 'button',
            bindings: [
              { device: 'keyboard', key: ' ' },
              { device: 'controller', button: 'south' },
            ],
          },
          {
            name: 'interact',
            type: 'button',
            bindings: [
              { device: 'keyboard', key: 'e' },
              { device: 'controller', button: 'east' },
            ],
          },
          {
            name: 'sprint',
            type: 'button',
            bindings: [
              { device: 'keyboard', key: 'shift' },
              { device: 'controller', button: 'shoulderL' },
            ],
          },
          {
            name: 'pause',
            type: 'button',
            bindings: [
              { device: 'keyboard', key: 'escape' },
              { device: 'controller', button: 'start' },
            ],
          },
        ],
      },
      ui: {
        enabled: false,
        actions: [
          {
            name: 'navigate',
            type: 'vector2',
            bindings: [
              { device: 'keyboard', up: 'arrowup', down: 'arrowdown', left: 'arrowleft', right: 'arrowright' },
              { device: 'keyboard', up: 'w', down: 's', left: 'a', right: 'd' },
              { device: 'controller', stick: 'leftStick' },
              { device: 'controller', dpad: true },
            ],
          },
          {
            name: 'confirm',
            type: 'button',
            bindings: [
              { device: 'keyboard', key: 'enter' },
              { device: 'keyboard', key: ' ' },
              { device: 'controller', button: 'south' },
            ],
          },
          {
            name: 'cancel',
            type: 'button',
            bindings: [
              { device: 'keyboard', key: 'escape' },
              { device: 'controller', button: 'east' },
            ],
          },
        ],
      },
    },
  };
}

function cloneAction(raw: unknown): InputActionDefinition | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.name !== 'string' || !obj.name.trim()) return null;
  const bindings = Array.isArray(obj.bindings) ? obj.bindings : [];

  if (obj.type === 'button') {
    return {
      name: obj.name,
      type: 'button',
      bindings: bindings
        .filter((b): b is ButtonBinding => Boolean(b && typeof b === 'object' && typeof (b as Record<string, unknown>).device === 'string'))
        .map((b) => ({ ...b })),
    };
  }
  if (obj.type === 'axis') {
    return {
      name: obj.name,
      type: 'axis',
      bindings: bindings
        .filter((b): b is AxisBinding => Boolean(b && typeof b === 'object' && typeof (b as Record<string, unknown>).device === 'string'))
        .map((b) => ({ ...b })),
    };
  }
  if (obj.type === 'vector2') {
    return {
      name: obj.name,
      type: 'vector2',
      bindings: bindings
        .filter((b): b is Vector2Binding => Boolean(b && typeof b === 'object' && typeof (b as Record<string, unknown>).device === 'string'))
        .map((b) => ({ ...b })),
    };
  }
  return null;
}

/**
 * Parses and validates an InputMapConfig from a JSON string or plain object.
 */
export function parseInputMapConfig(input: string | Record<string, unknown>): InputMapConfig {
  const raw = typeof input === 'string' ? JSON.parse(input) : input;
  const config: InputMapConfig = {
    version: 1,
    keyboardSlot: 0,
    defaultJoyConMode: 'horizontal',
    maps: {},
  };

  if (!raw || typeof raw !== 'object') return config;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.keyboardSlot === 'number' && Number.isInteger(obj.keyboardSlot) && obj.keyboardSlot >= 0) {
    config.keyboardSlot = obj.keyboardSlot;
  }

  if (obj.defaultJoyConMode === 'horizontal' || obj.defaultJoyConMode === 'vertical' || obj.defaultJoyConMode === 'dual') {
    config.defaultJoyConMode = obj.defaultJoyConMode;
  }

  if (obj.maps && typeof obj.maps === 'object') {
    const rawMaps = obj.maps as Record<string, unknown>;
    for (const mapName of Object.keys(rawMaps)) {
      const entry = rawMaps[mapName];
      if (!entry || typeof entry !== 'object') continue;
      const mapObj = entry as Record<string, unknown>;
      const rawActions = Array.isArray(mapObj.actions) ? mapObj.actions : [];
      const actions: InputActionDefinition[] = [];
      for (const a of rawActions) {
        const parsed = cloneAction(a);
        if (parsed) actions.push(parsed);
      }
      const parsedMap: InputActionMapConfig = {
        enabled: mapObj.enabled !== false,
        actions,
      };
      config.maps[mapName] = parsedMap;
    }
  }

  if (obj.calibration && typeof obj.calibration === 'object') {
    config.calibration = parseCalibrationConfig(obj.calibration as Record<string, unknown>);
  }

  return config;
}

/** Serializes an InputMapConfig to formatted JSON suitable for versioned project files. */
export function serializeInputMapConfig(config: InputMapConfig): string {
  return JSON.stringify(config, null, 2);
}
