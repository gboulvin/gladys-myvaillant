// -----------------------------------------------------------------------------
// myVAILLANT cloud client (the service behind the myVAILLANT / senso app).
//
// The endpoints and the login flow follow the open-source myPyllant library,
// which the Home Assistant "myVAILLANT" integration is built on. Vaillant
// publishes no official API: it can change without notice.
//
// Everything goes through an injectable `fetch`, so the tests never touch the
// network. The tokens live in memory only; nothing secret is logged.
// -----------------------------------------------------------------------------

import { createHash, randomBytes } from 'node:crypto';

const IDENTITY = 'https://identity.vaillant-group.com/auth/realms';
const API_BASE = 'https://api.vaillant-group.com/service-connected-control/end-user-app-api/v1';
const CLIENT_ID = 'myvaillant';
const REDIRECT_URI = 'enduservaillant.page.link://login';
// Public key of the mobile app (the same one myPyllant ships), not a secret.
const SUBSCRIPTION_KEY = '1e0a2f3511fb4c5bbb1c7f9fedd20b1c';
const USER_AGENT = 'okhttp/4.9.2';
const TOKEN_MARGIN_MS = 60_000;
// `fetch` alone waits up to 5 minutes for a silent server: every request
// gives up after this delay.
export const REQUEST_TIMEOUT_MS = 15_000;

// Brands whose realm carries no country.
const COUNTRYLESS_BRANDS = new Set(['bulex', 'glow-worm', 'demirdokum']);

export class VaillantError extends Error {
  constructor(message, { status, cause } = {}) {
    super(message, { cause });
    this.name = 'VaillantError';
    this.status = status;
  }
}

/** Keycloak realm of a brand/country pair, e.g. `vaillant-france-b2c`. */
export function getRealm(brand, country) {
  if (COUNTRYLESS_BRANDS.has(brand) || !country) {
    return `${brand}-b2c`;
  }
  return `${brand}-${country}-b2c`;
}

/** PKCE verifier and its S256 challenge. */
export function generatePkce() {
  const verifier = randomBytes(64).toString('hex');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  return { verifier, challenge };
}

const unescapeHtml = (text) =>
  text
    .replaceAll('&amp;', '&')
    .replaceAll('&#61;', '=')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'");

// Cookies of a response, as a `Cookie` request header fragment.
function cookiesOf(response) {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0])
    .join('; ');
}

export class VaillantClient {
  /**
   * @param {{ username: string, password: string, brand: string, country?: string }} account
   * @param {{ fetch?: typeof fetch, now?: () => number }} [options]
   */
  constructor(account, { fetch: fetchImpl = globalThis.fetch, now = Date.now } = {}) {
    this.account = account;
    this.fetch = fetchImpl;
    this.now = now;
    this.realm = getRealm(account.brand, account.country);
    this.token = null;
  }

  /** Every HTTP exchange, with its deadline. */
  call(url, init) {
    return this.fetch(url, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  }

  // --- Authentication ---------------------------------------------------------

  async login() {
    const { username, password } = this.account;
    if (!username || !password) {
      throw new VaillantError('Missing myVAILLANT username or password');
    }
    const { verifier, challenge } = generatePkce();
    const authorizeUrl = new URL(`${IDENTITY}/${this.realm}/protocol/openid-connect/auth`);
    authorizeUrl.search = new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: REDIRECT_URI,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).toString();

    const page = await this.call(authorizeUrl, {
      redirect: 'manual',
      headers: { 'User-Agent': USER_AGENT },
    });
    let code = codeFromLocation(page.headers.get('location'));
    if (!code) {
      const html = await page.text();
      const match = html.match(/action="([^"]*login-actions\/authenticate[^"]*)"/);
      if (!match) {
        throw new VaillantError('The myVAILLANT login page has an unexpected format');
      }
      const answer = await this.call(unescapeHtml(match[1]), {
        method: 'POST',
        redirect: 'manual',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded',
          Cookie: cookiesOf(page),
        },
        body: new URLSearchParams({ username, password, credentialId: '' }).toString(),
      });
      code = codeFromLocation(answer.headers.get('location'));
      if (!code) {
        throw new VaillantError(
          'myVAILLANT login refused: check the username, password and country',
        );
      }
    }
    await this.requestToken({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: REDIRECT_URI,
    });
  }

  async requestToken(params) {
    const response = await this.call(`${IDENTITY}/${this.realm}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ client_id: CLIENT_ID, ...params }).toString(),
    });
    if (!response.ok) {
      throw new VaillantError(`myVAILLANT token request failed (HTTP ${response.status})`, {
        status: response.status,
      });
    }
    const body = await response.json();
    this.token = {
      access: body.access_token,
      refresh: body.refresh_token,
      expiresAt: this.now() + Number(body.expires_in ?? 300) * 1000,
    };
  }

  /** A valid access token: reuse, refresh, or log in again. */
  async accessToken() {
    if (this.token && this.now() < this.token.expiresAt - TOKEN_MARGIN_MS) {
      return this.token.access;
    }
    if (this.token?.refresh) {
      try {
        await this.requestToken({ grant_type: 'refresh_token', refresh_token: this.token.refresh });
        return this.token.access;
      } catch {
        this.token = null;
      }
    }
    await this.login();
    return this.token.access;
  }

  // --- API --------------------------------------------------------------------

  async request(method, path, body) {
    const send = async () =>
      this.call(`${API_BASE}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${await this.accessToken()}`,
          'ocp-apim-subscription-key': SUBSCRIPTION_KEY,
          'x-app-identifier': 'VAILLANT',
          'User-Agent': USER_AGENT,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    let response = await send();
    if (response.status === 401) {
      // The token was revoked early: one fresh login, then give up.
      this.token = null;
      response = await send();
    }
    if (!response.ok) {
      throw new VaillantError(
        `myVAILLANT request ${method} ${path} failed (HTTP ${response.status})`,
        {
          status: response.status,
        },
      );
    }
    if (response.status === 204) {
      return null;
    }
    return response.json().catch((err) => {
      // A body cut by the deadline is not an empty answer.
      if (err?.name === 'TimeoutError') throw err;
      return null;
    });
  }

  /** The homes of the account: `[{ systemId, homeName }]`. */
  async getHomes() {
    const homes = await this.request('GET', '/homes');
    return (Array.isArray(homes) ? homes : []).map((home) => ({
      systemId: home.systemId,
      homeName: home.homeName ?? home.nickname ?? home.systemId,
    }));
  }

  /** Raw configuration + state of a system. */
  getSystem(systemId) {
    return this.request('GET', `/systems/${systemId}/tli`);
  }

  setZoneSetpoint(systemId, zoneIndex, temperature) {
    return this.request(
      'PATCH',
      `/systems/${systemId}/tli/zones/${zoneIndex}/manual-mode-setpoint`,
      {
        setpoint: temperature,
        type: 'HEATING',
      },
    );
  }

  // A quick veto overrides the schedule for a few hours, then the schedule
  // resumes: what the app does when the zone follows its time program.
  setZoneQuickVeto(systemId, zoneIndex, temperature, hours = 3) {
    return this.request('POST', `/systems/${systemId}/tli/zones/${zoneIndex}/quick-veto`, {
      desiredRoomTemperatureSetpoint: temperature,
      duration: hours,
    });
  }

  setHotWaterSetpoint(systemId, index, temperature) {
    return this.request(
      'PATCH',
      `/systems/${systemId}/tli/domestic-hot-water/${index}/temperature`,
      {
        setpoint: Math.round(temperature),
      },
    );
  }
}

function codeFromLocation(location) {
  if (!location) {
    return null;
  }
  const query = location.split('?')[1] ?? '';
  return new URLSearchParams(query).get('code');
}
