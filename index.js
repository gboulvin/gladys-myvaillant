// -----------------------------------------------------------------------------
// Entry point of the myVAILLANT integration: SDK wiring only. The work lives in
// src/service.js (cloud + Gladys), src/devices/, src/scenes.js, src/widgets.js.
// Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { Service } from './src/service.js';
import { t } from './src/i18n.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = new Service(gladys);
service.configure(normalizeConfig());

const NOT_CONFIGURED = t(
  'Set your myVAILLANT username and password in the configuration.',
  'Renseignez votre identifiant et votre mot de passe myVAILLANT dans la configuration.',
  'Geben Sie Benutzername und Passwort von myVAILLANT in der Konfiguration ein.',
  'Introduzca su usuario y contraseña de myVAILLANT en la configuración.',
);

// Read the cloud, then keep Gladys and the dashboards in sync.
async function sync({ publishDevices = false } = {}) {
  try {
    await service.refresh();
    if (publishDevices) {
      await gladys.publishDiscoveredDevices(service.discoveredDevices());
    }
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Cloud read failed', err.message);
    await gladys
      .setConnectionStatus(false, {
        en: 'Cannot reach myVAILLANT: check the account and the integration logs.',
        fr: "Impossible de joindre myVAILLANT : vérifiez le compte et les logs de l'intégration.",
        de: 'myVAILLANT nicht erreichbar: Konto und Logs der Integration prüfen.',
        es: 'No se puede acceder a myVAILLANT: revise la cuenta y los registros.',
      })
      .catch(() => {});
    throw err;
  }
}

// Discovery: Gladys asks for the devices of the account.
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> reading the account');
  await sync({ publishDevices: true });
});

// Command: the user sets a target temperature.
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.setValue(device, feature, value);
});

// Polling: one read of the cloud serves every device, at the user's interval.
gladys.onPoll(async () => {
  if (!service.configured) {
    return;
  }
  if (await service.refreshIfDue()) {
    refreshWidgets(gladys);
  }
});

// Manifest action: the "test the connection" button.
gladys.onAction('test_connection', async () => {
  if (!service.configured) {
    return NOT_CONFIGURED;
  }
  const systems = await service.refresh();
  return t(
    `Connection OK: ${systems.length} system(s) found.`,
    `Connexion réussie : ${systems.length} système(s) trouvé(s).`,
    `Verbindung erfolgreich: ${systems.length} System(e) gefunden.`,
    `Conexión correcta: ${systems.length} sistema(s) encontrado(s).`,
  );
});

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, service }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, service }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.configure(normalizeConfig(newConfig));
  if (service.configured) {
    await sync({ publishDevices: true }).catch(() => {});
  }
});

gladys.on('connected', async () => {
  try {
    service.configure(normalizeConfig(await gladys.getConfig()));
    if (!service.configured) {
      await gladys.setConnectionStatus(false, NOT_CONFIGURED);
      return;
    }
    await sync({ publishDevices: true });
  } catch (err) {
    logger.error('Post-connection initialization failed', err.message);
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the myVAILLANT integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
