import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { Service } from '../src/service.js';
import { normalizeConfig } from '../src/config.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { OVERVIEW_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { zone } from '../src/devices/index.js';
import { FakeClient } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ username: 'me', password: 'pw' });

function setup(overrides = {}) {
  const gladys = createFakeGladys();
  const client = new FakeClient();
  let now = 1_000_000;
  const service = new Service(gladys, { createClient: () => client, now: () => now });
  service.configure({ ...config, ...overrides });
  gladys.onSetValue((device, feature, value) => service.setValue(device, feature, value));
  return { gladys, client, service, advance: (ms) => (now += ms) };
}

test('refresh publishes every state of the account', async () => {
  const { gladys, service } = setup();
  await service.refresh();
  const byId = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.equal(Object.keys(byId).length, 7);
  assert.equal(byId[gladys.externalIds('system', 'sys-1').feature('outdoor-temperature')], 7.5);
  assert.equal(byId[gladys.externalIds('zone', 'sys-1-zone-0').feature('heating')], 1);
  assert.equal(byId[gladys.externalIds('hot-water', 'sys-1-dhw-0').feature('temperature')], 48);
});

test('discovered devices carry the mandatory feature fields and stable ids', async () => {
  const { gladys, service } = setup();
  await service.refresh();
  const devices = service.discoveredDevices();
  assert.equal(devices.length, 3);
  assert.equal(devices[1].external_id, gladys.externalIds('zone', 'sys-1-zone-0').device);
  await gladys.publishDiscoveredDevices(devices); // the fake refuses an invalid payload
  for (const feature of devices.flatMap((d) => d.features)) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
    }
  }
});

test('refresh without credentials explains what to do', async () => {
  const { service } = setup({ username: '' });
  await assert.rejects(service.refresh(), /username and password/);
});

test('polls inside the user interval are skipped', async () => {
  const { service, advance } = setup({ poll_frequency: 300 });
  assert.equal(await service.refreshIfDue(), true);
  advance(60_000);
  assert.equal(await service.refreshIfDue(), false);
  advance(250_000);
  assert.equal(await service.refreshIfDue(), true);
});

test('heating_changed fires on a transition only, not at the first read', async () => {
  const { gladys, client, service } = setup();
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 0);
  client.raw.state.zones[0].heatingState = 'STANDBY';
  await service.refresh();
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, 'heating_changed');
  assert.deepEqual(data, {
    device: gladys.externalIds('zone', 'sys-1-zone-0').device,
    zone: 'Living room',
    state: 'off',
  });
});

test('low_water_pressure fires once when the pressure drops under 1 bar', async () => {
  const { gladys, client, service } = setup();
  await service.refresh();
  client.raw.state.system.systemWaterPressure = 0.7;
  await service.refresh();
  await service.refresh();
  const events = gladys.fake.sceneEvents.filter((e) => e.key === 'low_water_pressure');
  assert.equal(events.length, 1);
  assert.equal(events[0].data.pressure, 0.7);
});

test('every event the service fires only carries declared keys', async () => {
  const { gladys, client, service } = setup();
  await service.refresh();
  client.raw.state.zones[0].heatingState = 'STANDBY';
  client.raw.state.system.systemWaterPressure = 0.5;
  await service.refresh();
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === key);
    const declared = [...trigger.fields, ...trigger.variables].map((f) => f.key);
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}.${name} is not declared`);
      assert.ok(typeof value !== 'object');
    }
  }
});

test('a target on a manual zone changes the setpoint and echoes the state', async () => {
  const { gladys, client, service } = setup();
  await service.refresh();
  const [, zoneDevice] = service.discoveredDevices();
  const feature = zoneDevice.features.find((f) => f.external_id.endsWith(':target'));
  const ack = await gladys.fake.setValue(zoneDevice, feature, 22.3);
  assert.equal(ack.success, true);
  assert.deepEqual(client.calls, [['setpoint', 'sys-1', 0, 22.5]]);
  assert.equal(gladys.fake.states.at(-1).state, 22.5);
});

test('a target on a zone following its schedule uses a quick veto', async () => {
  const { client, service } = setup();
  client.raw.properties.zones[0].heating.operationModeHeating = 'TIME_CONTROLLED';
  await service.refresh();
  await service.setTargetByDevice(service.discoveredDevices()[1].external_id, 19);
  assert.equal(client.calls[0][0], 'veto');
});

test('targets are clamped, and read-only features refuse commands', async () => {
  const { gladys, client, service } = setup();
  await service.refresh();
  assert.equal(zone.clampSetpoint(99), 30);
  assert.throws(() => zone.clampSetpoint('abc'), /Invalid/);
  const [systemDevice, , hotWaterDevice] = service.discoveredDevices();
  const ack = await gladys.fake.setValue(systemDevice, systemDevice.features[0], 20);
  assert.equal(ack.success, false);
  assert.match(ack.error, /No command/);
  await service.setTargetByDevice(hotWaterDevice.external_id, 80);
  assert.deepEqual(client.calls.at(-1), ['dhw', 'sys-1', 0, 70]);
});

test('scene actions run against the service and return their declared outputs', async () => {
  const { gladys, client, service } = setup();
  const refreshed = await SCENE_ACTIONS.refresh_data(gladys, { service });
  assert.deepEqual(refreshed, { systems: 1 });
  const device = service.discoveredDevices()[1].external_id;
  const out = await SCENE_ACTIONS.set_target_temperature(gladys, {
    fields: { device, temperature: 20 },
    service,
  });
  assert.deepEqual(out, { applied: 20 });
  assert.equal(client.calls.length, 1);
  await assert.rejects(
    SCENE_ACTIONS.set_target_temperature(gladys, {
      fields: { device: service.discoveredDevices()[0].external_id, temperature: 20 },
      service,
    }),
    /no target/,
  );
  for (const action of manifest.scene_actions) {
    const declared = action.outputs.map((o) => o.key);
    assert.ok(declared.length > 0);
  }
});

test('the widget content is valid and its live tiles reference published features', async () => {
  const { gladys, service } = setup();
  await service.refresh();
  const content = await WIDGETS[OVERVIEW_WIDGET].get(gladys, { service });
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    service.discoveredDevices().flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length >= 3);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature));
  }
});

test('the widget asks to configure before any data, and its refresh button works', async () => {
  const { gladys, service } = setup();
  const empty = await WIDGETS[OVERVIEW_WIDGET].get(gladys, { service });
  assert.deepEqual(validateWidgetContent(empty), []);
  const button = empty.components.find((c) => c.type === 'button');
  const toast = await WIDGETS[OVERVIEW_WIDGET].action(gladys, {
    actionKey: button.action.key,
    service,
  });
  assert.ok(toast.en.length <= 200);
  assert.equal(service.systems.length, 1);
  await assert.rejects(
    WIDGETS[OVERVIEW_WIDGET].action(gladys, { actionKey: 'nope', service }),
    /Unknown widget action/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
