import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSystem, toSnakeCase } from '../src/vaillant/state.js';
import { RAW_SYSTEM } from './fixtures.js';

test('toSnakeCase converts nested keys', () => {
  assert.deepEqual(toSnakeCase({ aB: [{ cDe: 1 }] }), { a_b: [{ c_de: 1 }] });
});

test('parseSystem merges the blocks by index', () => {
  const system = parseSystem('sys-1', 'Home', RAW_SYSTEM);
  assert.equal(system.outdoorTemperature, 7.5);
  assert.equal(system.waterPressure, 1.6);
  assert.deepEqual(system.zones[0], {
    index: 0,
    name: 'Living room',
    temperature: 20.5,
    setpoint: 21,
    heating: true,
    mode: 'MANUAL',
    special: 'NONE',
  });
  assert.equal(system.hotWater[0].temperature, 48);
  assert.equal(system.hotWater[0].mode, 'AUTO');
});

test('parseSystem tolerates an empty answer', () => {
  const system = parseSystem('s', '', null);
  assert.equal(system.name, 's');
  assert.equal(system.outdoorTemperature, null);
  assert.deepEqual(system.zones, []);
});
