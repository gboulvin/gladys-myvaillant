// Device type: ZONE. One per heating zone (a room or a circuit): measured
// temperature, heating activity and the target temperature, the only command.

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const TYPE = 'zone';
export const FEATURE = { TEMPERATURE: 'temperature', HEATING: 'heating', TARGET: 'target' };
export const MIN_SETPOINT = 5;
export const MAX_SETPOINT = 30;

export const platformId = (system, zone) => `${system.id}-zone-${zone.index}`;

export const list = (system) => system.zones;

export function buildDevice(gladys, system, zone) {
  const ids = gladys.externalIds(TYPE, platformId(system, zone));
  return {
    name: `${system.name} - ${zone.name}`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Room temperature',
        external_id: ids.feature(FEATURE.TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -10,
        max: 50,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
        type: DEVICE_FEATURE_TYPES.THERMOSTAT.OPERATING_STATE,
        min: 0,
        max: 1,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
        type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: MIN_SETPOINT,
        max: MAX_SETPOINT,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
    ],
  };
}

export function states(gladys, system, zone) {
  const ids = gladys.externalIds(TYPE, platformId(system, zone));
  return [
    [ids.feature(FEATURE.TEMPERATURE), zone.temperature],
    [ids.feature(FEATURE.HEATING), zone.heating === null ? null : Number(zone.heating)],
    [ids.feature(FEATURE.TARGET), zone.setpoint],
  ];
}

/** Set the target temperature; resolves the value the cloud received. */
export async function setTarget(client, system, zone, value) {
  const temperature = clampSetpoint(value);
  // Following the time program: a quick veto lasts a few hours then the
  // schedule resumes. Otherwise the manual setpoint is changed.
  if (String(zone.mode).toUpperCase() === 'TIME_CONTROLLED') {
    await client.setZoneQuickVeto(system.id, zone.index, temperature);
  } else {
    await client.setZoneSetpoint(system.id, zone.index, temperature);
  }
  return temperature;
}

export function clampSetpoint(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Invalid temperature: ${value}`);
  }
  // The boilers work by half degrees.
  return Math.min(MAX_SETPOINT, Math.max(MIN_SETPOINT, Math.round(number * 2) / 2));
}
