// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` and registered by
// index.js with `gladys.onSceneAction(key, ...)`. The handlers receive the
// RESOLVED fields and return the declared scalar `outputs`; throwing fails
// this action only. Scene TRIGGERS are fired by the service on transitions
// (src/service.js), never as a consequence of an action.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async refresh_data(gladys, { service }) {
    logger.info('Scene action refresh_data');
    const systems = await service.refresh();
    return { systems: systems.length };
  },

  // `device` is the external_id of a zone or hot water device ("source": "devices").
  async set_target_temperature(gladys, { fields, service }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device}`);
    const applied = await service.setTargetByDevice(fields.device, fields.temperature);
    return { applied };
  },
};
