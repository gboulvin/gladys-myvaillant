// -----------------------------------------------------------------------------
// The service ties the cloud client to Gladys: it reads the systems, publishes
// the states, fires the scene triggers on transitions and runs the commands.
// One read of the cloud serves every device, so a poll of any device refreshes
// all of them, at most once per `poll_frequency`.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { VaillantClient } from './vaillant/client.js';
import { parseSystem } from './vaillant/state.js';
import {
  buildDiscoveredDevices,
  collectStates,
  deviceIdOf,
  findTarget,
  zone,
} from './devices/index.js';

const logger = createLogger({ name: 'myvaillant' });

// Below this pressure (bar) a heating circuit needs water.
export const LOW_PRESSURE_BAR = 1;

const POLL_TOLERANCE_MS = 30_000;

export class Service {
  constructor(gladys, { createClient, now = Date.now } = {}) {
    this.gladys = gladys;
    this.now = now;
    this.createClient = createClient ?? ((account) => new VaillantClient(account));
    this.config = null;
    this.client = null;
    this.systems = [];
    this.lastRead = null;
    // Previous observations, to fire an event once per transition.
    this.heating = new Map();
    this.lowPressure = new Map();
    this.primed = false;
  }

  configure(config) {
    const changed =
      !this.config ||
      ['username', 'password', 'brand', 'country'].some((key) => this.config[key] !== config[key]);
    this.config = config;
    if (changed) {
      this.client = null;
      this.lastRead = null;
      this.primed = false;
    }
  }

  get configured() {
    return Boolean(this.config?.username && this.config?.password);
  }

  /** Read the cloud, publish the states, fire the triggers. */
  async refresh() {
    if (!this.configured) {
      throw new Error('Set the myVAILLANT username and password in the configuration.');
    }
    this.client ??= this.createClient(this.config);
    const homes = await this.client.getHomes();
    const systems = [];
    for (const home of homes) {
      const raw = await this.client.getSystem(home.systemId);
      systems.push(parseSystem(home.systemId, home.homeName, raw));
    }
    this.systems = systems;
    this.lastRead = this.now();
    const batch = collectStates(this.gladys, systems);
    if (batch.length > 0) {
      await this.gladys.publishStates(batch);
    }
    await this.fireTriggers();
    return systems;
  }

  /** Poll entry point: read only when the user's interval elapsed. */
  async refreshIfDue() {
    if (
      this.lastRead !== null &&
      this.now() - this.lastRead < this.config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await this.refresh();
    return true;
  }

  discoveredDevices() {
    return buildDiscoveredDevices(this.gladys, this.systems);
  }

  async fireTriggers() {
    const { gladys } = this;
    const prime = !this.primed;
    for (const sys of this.systems) {
      for (const item of sys.zones) {
        if (item.heating === null) {
          continue;
        }
        const device = deviceIdOf(gladys, zone, sys, item);
        const before = this.heating.get(device);
        this.heating.set(device, item.heating);
        if (!prime && before !== undefined && before !== item.heating) {
          await this.fire('heating_changed', {
            device,
            zone: item.name,
            state: item.heating ? 'on' : 'off',
          });
        }
      }
      if (sys.waterPressure !== null) {
        const low = sys.waterPressure < LOW_PRESSURE_BAR;
        const before = this.lowPressure.get(sys.id);
        this.lowPressure.set(sys.id, low);
        if (!prime && low && before === false) {
          const first = sys.zones[0] ?? null;
          await this.fire('low_water_pressure', {
            device: first ? deviceIdOf(gladys, zone, sys, first) : sys.id,
            system: sys.name,
            pressure: sys.waterPressure,
          });
        }
      }
    }
    this.primed = true;
  }

  async fire(key, data) {
    try {
      await this.gladys.publishSceneEvent(key, data);
    } catch (err) {
      logger.error(`Scene event ${key} refused`, err);
    }
  }

  /** A command from Gladys on a feature. */
  async setValue(device, feature, value) {
    if (this.systems.length === 0) {
      await this.refresh();
    }
    const target = findTarget(this.gladys, this.systems, device, feature);
    if (!target || !target.type.setTarget || target.featureKey !== 'target') {
      throw new Error(`No command for ${feature.external_id}`);
    }
    const applied = await target.type.setTarget(this.client, target.system, target.item, value);
    target.item.setpoint = applied;
    await this.gladys.publishStates(
      collectStates(this.gladys, this.systems).filter(
        (s) => s.device_feature_external_id === feature.external_id,
      ),
    );
    return applied;
  }

  /** Set a target by device external_id (scene action, widget). */
  async setTargetByDevice(externalId, value) {
    if (this.systems.length === 0) {
      await this.refresh();
    }
    const device = { external_id: externalId };
    const target = findTarget(this.gladys, this.systems, device, null);
    if (!target || !target.type.setTarget) {
      throw new Error('This device has no target temperature.');
    }
    return this.setValue(device, { external_id: `${externalId}:target` }, value);
  }
}
