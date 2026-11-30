// Device type: SYSTEM. One per heating system (boiler or heat pump): outdoor
// temperature and water pressure, both read-only sensors.

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const TYPE = 'system';
export const FEATURE = { OUTDOOR: 'outdoor-temperature', PRESSURE: 'water-pressure' };

export const platformId = (system) => system.id;

export const list = (system) => [system];

export function buildDevice(gladys, system) {
  const ids = gladys.externalIds(TYPE, platformId(system));
  return {
    name: `${system.name} - system`,
    external_id: ids.device,
    // Gladys polls once a minute at most; the user's interval is applied by the
    // service (see src/service.js), so the published frequency never changes.
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Outdoor temperature',
        external_id: ids.feature(FEATURE.OUTDOOR),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: -60,
        max: 60,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Water pressure',
        external_id: ids.feature(FEATURE.PRESSURE),
        category: DEVICE_FEATURE_CATEGORIES.PRESSURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.BAR,
        min: 0,
        max: 10,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

export function states(gladys, system) {
  const ids = gladys.externalIds(TYPE, platformId(system));
  return [
    [ids.feature(FEATURE.OUTDOOR), system.outdoorTemperature],
    [ids.feature(FEATURE.PRESSURE), system.waterPressure],
  ];
}
