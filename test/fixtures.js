// Fake cloud answers and a fake client: the tests never touch the network.

export const RAW_SYSTEM = {
  configuration: {
    zones: [{ index: 0, general: { name: 'Living room' } }],
    dhw: [{ index: 0 }],
  },
  state: {
    system: { outdoorTemperature: 7.5, systemWaterPressure: 1.6 },
    zones: [
      {
        index: 0,
        currentRoomTemperature: 20.5,
        desiredRoomTemperatureSetpoint: 21,
        heatingState: 'HEATING_ACTIVE',
        currentSpecialFunction: 'NONE',
      },
    ],
    dhw: [{ index: 0, currentDhwTemperature: 48, tappingSetpoint: 55, operationModeDhw: 'AUTO' }],
  },
  properties: {
    zones: [{ index: 0, heating: { operationModeHeating: 'MANUAL' } }],
  },
};

export class FakeClient {
  constructor() {
    this.raw = structuredClone(RAW_SYSTEM);
    this.calls = [];
  }
  async getHomes() {
    return [{ systemId: 'sys-1', homeName: 'Home' }];
  }
  async getSystem() {
    return structuredClone(this.raw);
  }
  async setZoneSetpoint(...args) {
    this.calls.push(['setpoint', ...args]);
  }
  async setZoneQuickVeto(...args) {
    this.calls.push(['veto', ...args]);
  }
  async setHotWaterSetpoint(...args) {
    this.calls.push(['dhw', ...args]);
  }
}
