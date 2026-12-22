import { describe, expect, it } from 'vitest';
import {
  defineInspector, description, enumOf, getInspectorSpec, hasInspectorSpec, header, hidden, label, max, min, order,
  range, readOnly, space, tooltip, unit,
} from '../src/core/inspector';

enum Mode { Walk, Run }

@description('Moves the player.')
class Mover {
  @header('Movement') @range(0, 20, 0.5) @unit('m/s') @tooltip('On flat ground')
  speed = 4;
  @enumOf(Mode) mode = Mode.Walk;
  @readOnly jumps = 0;
  @hidden lastGround = 0;
  @space(12) @label('Top') @min(0) @max(9) @order(1) top?: number;
  @description('Said before the field.') note = '';
  plain = true;
}

class Runner extends Mover {
  @range(0, 40) override speed = 10;
  @header('Running') stamina = 1;
}

class Declared {
  static readonly inspector = defineInspector<Declared>({
    namespace: 'declared',
    description: 'Declared statically.',
    fields: { size: { range: { min: 1, max: 4 } }, secret: { hidden: true } },
  });
  size = 2;
  secret = 0;
}

class Both {
  static readonly inspector = defineInspector<Both>({ fields: { value: { label: 'From static' } } });
  @label('From attribute') @range(0, 1) value = 0.5;
}

describe('inspector attributes', () => {
  it('records each attribute on the field', () => {
    const spec = getInspectorSpec(Mover);
    expect(spec.description).toBe('Moves the player.');
    expect(spec.fields['speed']).toEqual({ header: 'Movement', range: { min: 0, max: 20, step: 0.5 }, unit: 'm/s', tooltip: 'On flat ground' });
    expect(spec.fields['mode']).toEqual({ enum: Mode });
    expect(spec.fields['jumps']).toEqual({ readOnly: true });
    expect(spec.fields['lastGround']).toEqual({ hidden: true });
    expect(spec.fields['top']).toEqual({ space: 12, label: 'Top', min: 0, max: 9, order: 1 });
    expect(spec.fields['note']).toEqual({ description: 'Said before the field.' });
    expect(spec.fields['plain']).toBeUndefined();
  });

  it('runs no code per instance and keeps the values', () => {
    const mover = new Mover();
    expect(mover.speed).toBe(4);
    expect(Object.keys(mover)).toEqual(['speed', 'mode', 'jumps', 'lastGround', 'top', 'note', 'plain']);
  });

  it('merges a parent field by field without writing into the parent', () => {
    const spec = getInspectorSpec(Runner);
    expect(spec.fields['speed']).toEqual({ header: 'Movement', range: { min: 0, max: 40 }, unit: 'm/s', tooltip: 'On flat ground' });
    expect(spec.fields['stamina']).toEqual({ header: 'Running' });
    expect(spec.description).toBe('Moves the player.');
    expect(getInspectorSpec(Mover).fields['stamina']).toBeUndefined();
    expect(getInspectorSpec(Mover).fields['speed'].range).toEqual({ min: 0, max: 20, step: 0.5 });
  });

  it('reads a static declaration, and an instance as its class', () => {
    expect(getInspectorSpec(new Declared())).toEqual({
      namespace: 'declared',
      description: 'Declared statically.',
      fields: { size: { range: { min: 1, max: 4 } }, secret: { hidden: true } },
    });
  });

  it('lets the static declaration win over attributes in one class', () => {
    expect(getInspectorSpec(Both).fields['value']).toEqual({ label: 'From static', range: { min: 0, max: 1 } });
  });

  it('gives nothing for a class without a spec', () => {
    class Bare { x = 1; }
    expect(getInspectorSpec(Bare)).toEqual({ fields: {} });
    expect(hasInspectorSpec(Bare)).toBe(false);
    expect(hasInspectorSpec(Mover)).toBe(true);
    expect(getInspectorSpec(null)).toEqual({ fields: {} });
  });

  it('checks the field types', () => {
    class Typed {
      // @ts-expect-error a slider needs a number
      @range(0, 1) name = 'x';
      // @ts-expect-error a list of names needs a field of that enum
      @enumOf(Mode) label = 'walk';
      // @ts-expect-error a field name that does not exist
      static readonly inspector = defineInspector<Typed>({ fields: { missing: { hidden: true } } });
    }
    expect(Typed).toBeDefined();
  });
});
