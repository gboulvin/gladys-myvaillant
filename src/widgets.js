// -----------------------------------------------------------------------------
// Dashboard widgets. The manifest `widgets` field declares the identity; the
// content is DECLARATIVE (value, status, button...) and rendered by the core.
// Device-bound tiles are live; the computed status rows are served from the
// core cache until the TTL or a nudge (refreshWidgets).
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { t } from './i18n.js';
import { hotWater, system as systemType, zone as zoneType } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

export const OVERVIEW_WIDGET = 'heating_overview';
const ACTIONS = { REFRESH: 'refresh' };

function heatingItem(zone) {
  if (zone.heating === null) {
    return {
      value: t('Unknown', 'Inconnu', 'Unbekannt', 'Desconocido'),
      color: WIDGET_COLORS.NEUTRAL,
    };
  }
  return zone.heating
    ? { value: t('Heating', 'Chauffe', 'Heizt', 'Calentando'), color: WIDGET_COLORS.WARNING }
    : { value: t('Idle', 'Au repos', 'Bereit', 'En reposo'), color: WIDGET_COLORS.NEUTRAL };
}

export const WIDGETS = {
  [OVERVIEW_WIDGET]: {
    async get(gladys, { service }) {
      logger.debug(`onWidgetGet <- ${OVERVIEW_WIDGET}`);
      const [sys] = service.systems;
      const refreshButton = {
        type: 'button',
        label: t('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH, params: {} },
      };
      if (!sys) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: t(
                'No data yet: check the integration configuration.',
                "Pas encore de données : vérifiez la configuration de l'intégration.",
                'Noch keine Daten: Konfiguration der Integration prüfen.',
                'Aún no hay datos: revise la configuración de la integración.',
              ),
            },
            refreshButton,
          ],
        };
      }
      const outdoorId = systemType.buildDevice(gladys, sys).features[0].external_id;
      const components = [
        {
          type: 'value',
          label: t('Outdoor', 'Extérieur', 'Außen', 'Exterior'),
          icon: 'thermometer',
          device_feature: outdoorId,
        },
      ];
      for (const hw of sys.hotWater) {
        components.push({
          type: 'value',
          label: t('Hot water', 'Eau chaude', 'Warmwasser', 'Agua caliente'),
          icon: 'droplet',
          device_feature: hotWater.buildDevice(gladys, sys, hw).features[0].external_id,
        });
      }
      components.push({
        type: 'status',
        items: sys.zones.map((zone) => ({
          label: zone.name,
          icon: 'home',
          ...heatingItem(zone),
        })),
      });
      for (const zone of sys.zones) {
        components.push({
          type: 'value',
          label: zone.name,
          icon: 'thermometer',
          device_feature: zoneType.buildDevice(gladys, sys, zone).features[0].external_id,
        });
      }
      components.push(refreshButton);
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await service.refresh();
        return t(
          'Data refreshed.',
          'Données actualisées.',
          'Daten aktualisiert.',
          'Datos actualizados.',
        );
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
