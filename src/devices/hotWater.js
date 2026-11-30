// Device type: HOT WATER. One per domestic hot water circuit: tank
// temperature and the target temperature (command).

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const TYPE = 'hot-water';
export const FEATURE = { TEMPERATURE: 'temperature', TARGET: 'target' };
export const MIN_SETPOINT = 35;
export const MAX_SETPOINT = 70;

export const platformId = (system, hotWater) => `${system.id}-dhw-${hotWater.index}`;

export const list = (system) => system.hotWater;

export function buildDevice(gladys, system, hotWater) {
  const ids = gladys.externalIds(TYPE, platformId(system, hotWater));
  return {
    name: `${system.name} - hot water`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Hot water temperature',
        external_id: ids.feature(FEATURE.TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Hot water target temperature',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.TARGET_TEMPERATURE,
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

export function states(gladys, system, hotWater) {
  const ids = gladys.externalIds(TYPE, platformId(system, hotWater));
  return [
    [ids.feature(FEATURE.TEMPERATURE), hotWater.temperature],
    [ids.feature(FEATURE.TARGET), hotWater.setpoint],
  ];
}

export async function setTarget(client, system, hotWater, value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    throw new Error(`Invalid temperature: ${value}`);
  }
  const temperature = Math.min(MAX_SETPOINT, Math.max(MIN_SETPOINT, Math.round(number)));
  await client.setHotWaterSetpoint(system.id, hotWater.index, temperature);
  return temperature;
}
