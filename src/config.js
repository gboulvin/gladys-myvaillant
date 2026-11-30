// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module provides the defaults (they MUST
// match the manifest `default` values) and normalizes the received object.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  username: '',
  password: '',
  brand: 'vaillant',
  country: 'france',
  // Seconds between two reads of the cloud. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see src/service.js).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    username: String(raw.username ?? '').trim(),
    password: String(raw.password ?? ''),
    brand: String(raw.brand || DEFAULT_CONFIG.brand),
    country: String(raw.country || DEFAULT_CONFIG.country),
    // The cloud rate-limits: never faster than a minute.
    poll_frequency: Number.isFinite(frequency) ? Math.max(60, frequency) : 300,
  };
}
