// -----------------------------------------------------------------------------
// Turn the raw answer of the cloud into a small, stable model:
//
//   { id, name, outdoorTemperature, waterPressure,
//     zones: [{ index, name, temperature, setpoint, heating, mode }],
//     hotWater: [{ index, temperature, setpoint, mode }] }
//
// The cloud answers camelCase JSON whose layout differs between controllers
// (configuration / state / properties blocks merged by index, as myPyllant
// does): everything is read defensively, a missing value becomes `null`.
// -----------------------------------------------------------------------------

const toSnake = (key) => key.replace(/([A-Z])/g, '_$1').toLowerCase();

/** Deep-convert the keys of a JSON value to snake_case. */
export function toSnakeCase(value) {
  if (Array.isArray(value)) {
    return value.map(toSnakeCase);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [toSnake(k), toSnakeCase(v)]));
  }
  return value;
}

const num = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

// Merge the entries of several blocks that share an `index`.
function mergeByIndex(...lists) {
  const merged = new Map();
  for (const list of lists) {
    for (const [position, entry] of (Array.isArray(list) ? list : []).entries()) {
      const index = entry?.index ?? position;
      merged.set(index, { ...merged.get(index), ...entry, index });
    }
  }
  return [...merged.values()];
}

const heatingActive = (state) => {
  if (typeof state !== 'string') {
    return null;
  }
  return state.toUpperCase() === 'HEATING_ACTIVE' || state.toUpperCase() === 'HEATING';
};

/**
 * @param {string} systemId
 * @param {string} homeName
 * @param {object} raw answer of VaillantClient.getSystem
 */
export function parseSystem(systemId, homeName, raw) {
  const data = toSnakeCase(raw ?? {});
  const configuration = data.configuration ?? {};
  const state = data.state ?? {};
  const properties = data.properties ?? {};
  const system = state.system ?? {};

  const zones = mergeByIndex(configuration.zones, state.zones, properties.zones).map((zone) => ({
    index: zone.index,
    name: zone.general?.name ?? zone.name ?? `Zone ${zone.index + 1}`,
    temperature: num(zone.current_room_temperature),
    setpoint: num(zone.desired_room_temperature_setpoint),
    heating: heatingActive(zone.heating_state),
    mode: zone.heating?.operation_mode_heating ?? zone.operation_mode ?? null,
    special: zone.current_special_function ?? null,
  }));

  const hotWater = mergeByIndex(configuration.dhw, state.dhw, properties.dhw).map((dhw) => ({
    index: dhw.index,
    temperature: num(dhw.current_dhw_temperature),
    setpoint: num(dhw.tapping_setpoint ?? dhw.setpoint),
    mode: dhw.operation_mode_dhw ?? dhw.operation_mode ?? null,
  }));

  return {
    id: systemId,
    name: homeName || systemId,
    outdoorTemperature: num(system.outdoor_temperature),
    waterPressure: num(system.system_water_pressure),
    zones,
    hotWater,
  };
}
