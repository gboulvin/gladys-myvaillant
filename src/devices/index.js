// -----------------------------------------------------------------------------
// Device registry. The devices are not fixed: they follow the systems found in
// the user's myVAILLANT account. Each type lives in its own file and exposes:
//   - TYPE, platformId(system, item), list(system) -> items of that type
//   - buildDevice(gladys, system, item) : the discovery payload
//   - states(gladys, system, item)      : [[feature external_id, value]]
//   - setTarget(client, system, item, value) (optional): run a command
// Every feature carries `name`, `min`, `max`, `read_only` and `has_feedback`.
// -----------------------------------------------------------------------------

import * as system from './system.js';
import * as zone from './zone.js';
import * as hotWater from './hotWater.js';

export const DEVICE_TYPES = [system, zone, hotWater];

// Every scene trigger key the code fires: each must be declared in the
// manifest `scene_triggers` field (see test/manifest.test.js).
export const SCENE_TRIGGER_KEYS = ['heating_changed', 'low_water_pressure'];

const entries = (systems) =>
  systems.flatMap((sys) =>
    DEVICE_TYPES.flatMap((type) => type.list(sys).map((item) => ({ type, system: sys, item }))),
  );

export function buildDiscoveredDevices(gladys, systems) {
  return entries(systems).map(({ type, system: sys, item }) => type.buildDevice(gladys, sys, item));
}

/** Every known value, as a `publishStates` batch (unknown values skipped). */
export function collectStates(gladys, systems) {
  return entries(systems).flatMap(({ type, system: sys, item }) =>
    type
      .states(gladys, sys, item)
      .filter(([, state]) => state !== null && state !== undefined)
      .map(([id, state]) => ({ device_feature_external_id: id, state })),
  );
}

/** The device, system and item a Gladys device/feature pair designates. */
export function findTarget(gladys, systems, device, feature) {
  const found = entries(systems).find(
    ({ type, system: sys, item }) =>
      gladys.externalIds(type.TYPE, type.platformId(sys, item)).device === device.external_id,
  );
  if (!found) {
    return null;
  }
  const prefix = `${device.external_id}:`;
  const featureKey = feature?.external_id?.startsWith(prefix)
    ? feature.external_id.slice(prefix.length)
    : null;
  return { ...found, featureKey };
}

export function deviceIdOf(gladys, type, sys, item) {
  return gladys.externalIds(type.TYPE, type.platformId(sys, item)).device;
}

export { system, zone, hotWater };
