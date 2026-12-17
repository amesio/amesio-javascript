// Copyright (c) Amesio <support@amesio.com>

'use strict';

const axios = require('axios');
const {
  AmesioError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServerError,
} = require('./errors');
const { installRequestCompression } = require('./compression');
const { installRequestCredentials } = require('./command');

/**
 * Methods whose retry can apply a change twice, so every attempt of one call
 * carries the same `Idempotency-Key`.
 */
const NON_IDEMPOTENT_METHODS = new Set(['POST', 'PATCH']);

/**
 * A random v4 UUID, from Web Crypto where the runtime has it (browsers,
 * Node 19+) and from `node:crypto` otherwise.
 *
 * @returns {string}
 */
function newIdempotencyKey() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  return require('crypto').randomUUID();
}

/**
 * The headers one logical call adds to each of its attempts: an
 * `Idempotency-Key` minted once, so a POST retried after a 5xx that the server
 * did apply is not applied again. Nothing when the method is safe to repeat or
 * the caller already chose a key.
 *
 * @param {import('./command').Command} command
 * @returns {object}
 */
function callHeaders(command) {
  if (!NON_IDEMPOTENT_METHODS.has(String(command.method).toUpperCase())) {
    return {};
  }

  const hasKey = Object.keys(command.headers || {}).some((name) => name.toLowerCase() === 'idempotency-key');

  if (hasKey) {
    return {};
  }

  return {
    'Idempotency-Key': newIdempotencyKey(),
  };
}

/** One `name/version` product, both halves RFC 9110 tokens. */
const USER_AGENT_PRODUCT = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+\/[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const MAX_USER_AGENT_PRODUCTS = 8;
const MAX_USER_AGENT_PRODUCT_LENGTH = 64;

/** The environment variable that turns `X-User-Agent` off. */
const TELEMETRY_DISABLED_VARIABLE = 'AMESIO_TELEMETRY_DISABLED';

/**
 * Whether the code runs in a browser, which has no environment to read.
 *
 * @returns {boolean}
 */
function isBrowser() {
  return typeof globalThis.window !== 'undefined' && typeof globalThis.document !== 'undefined';
}

/**
 * Whether the environment turns `X-User-Agent` off:
 * `AMESIO_TELEMETRY_DISABLED` set to `1` or `true`, any casing, surrounding
 * whitespace ignored. A browser has no environment, and a bundler's `process`
 * stub there is not the user's, so it is never read in one.
 *
 * @returns {boolean}
 */
function isTelemetryDisabledByEnvironment() {
  if (isBrowser()) {
    return false;
  }

  const scope = globalThis.process;
  const value = scope && scope.env ? scope.env[TELEMETRY_DISABLED_VARIABLE] : undefined;

  if (typeof value !== 'string') {
    return false;
  }

  const flag = value.trim().toLowerCase();

  return flag === '1' || flag === 'true';
}

/**
 * The caller's products that are valid, at most the first 8. A bad entry, such
 * as a library's undefined version, is dropped rather than thrown on, so it
 * never fails its users' requests.
 *
 * @param {unknown} products - The products the caller passed.
 * @returns {string[]}
 */
function userAgentProducts(products) {
  if (!Array.isArray(products)) {
    return [];
  }

  return products
    .filter((product) => typeof product === 'string'
      && product.length <= MAX_USER_AGENT_PRODUCT_LENGTH
      && USER_AGENT_PRODUCT.test(product))
    .slice(0, MAX_USER_AGENT_PRODUCTS);
}

/**
 * The header that names the SDK to the API: `X-User-Agent` only. The standard
 * `User-Agent` stays whatever the runtime or the browser sends.
 *
 * @param {string} version - The SDK version.
 * @param {unknown} products - The caller's products, put in front of the SDK's.
 * @returns {object}
 */
function userAgentHeaders(version, products) {
  const userAgent = [
    ...userAgentProducts(products),
    `amesio-javascript/${version}`,
  ].join(' ');

  return { 'X-User-Agent': userAgent };
}

/**
 * The SDK's default headers without those the caller set under any casing, so
 * a caller's `X-User-Agent` replaces the SDK's rather than racing it.
 *
 * @param {object} defaults - The SDK's headers.
 * @param {object} headers - The caller's headers.
 * @returns {object}
 */
function defaultsNotIn(defaults, headers) {
  const taken = new Set(Object.keys(headers).map((name) => name.toLowerCase()));

  return Object.fromEntries(Object.entries(defaults).filter(([name]) => !taken.has(name.toLowerCase())));
}

/**
 * The header a credential travels in. Both at once would leave the API to pick
 * one, so the client refuses that rather than guess. An empty string counts as
 * not given.
 *
 * @param {{ apiKey?: string|null, accessToken?: string|null }} credential - The client's options, or
 *   one send's.
 * @returns {object} The credential header, or none.
 */
function credentialHeadersOf({ apiKey, accessToken }) {
  if (apiKey && accessToken) {
    throw new Error('Pass either `apiKey` or `accessToken` to the Amesio client, not both.');
  }

  if (apiKey) {
    return { 'X-API-Key': apiKey };
  }

  if (accessToken) {
    return { Authorization: `Bearer ${accessToken}` };
  }

  return {};
}

/**
 * HTTP client for communicating with the Amesio API.
 */
class Client {
  /**
   * Create a new Client with the given configuration options.
   *
   * @param {object} options - Client configuration options.
   * @param {string} [options.endpoint='https://api.amesio.com'] - Base URL for the API.
   * @param {string|null} [options.apiKey=null] - Workspace API key, sent as `X-API-Key`. Server-side
   *   code only: never ship a key to a browser or an app.
   * @param {string|null} [options.accessToken=null] - OAuth access token, sent as
   *   `Authorization: Bearer <token>`. Pass `apiKey` or `accessToken`, not both.
   * @param {object} [options.headers={}] - Default headers to include in every request, untouched.
   *   An `X-User-Agent` here replaces the SDK's own, products included. The SDK never sets
   *   `User-Agent` itself: it stays what the runtime or the browser sends, unless you pass one here.
   * @param {string[]} [options.userAgentProducts=[]] - Products that name what is built on this
   *   client, each one `name/version` (RFC 9110 token characters on both sides), put in front of
   *   the SDK's own in the order given: `['my-crm-sync/2.1.0']` sends
   *   `my-crm-sync/2.1.0 amesio-javascript/<version>`. An entry that is not
   *   one such product, or is longer than 64 characters, is ignored rather than thrown on, and
   *   only the first 8 valid entries are kept.
   * @param {boolean} [options.telemetryDisabled=false] - Sends no `X-User-Agent`, and ignores
   *   `userAgentProducts`. Outside a browser, setting the environment variable
   *   `AMESIO_TELEMETRY_DISABLED` to `1` or `true` (any casing) does the same; it is read once,
   *   when the client is created. A browser has no environment, so there only this option turns
   *   it off. Headers passed in `headers` are sent either way.
   * @param {number} [options.timeout=30000] - Request timeout in milliseconds.
   * @param {number} [options.maxRetries=3] - Maximum number of retries for retryable errors.
   * @param {number} [options.retryBaseDelay=500] - Base delay in ms for exponential backoff.
   * @param {{ threshold?: number } | false} [options.compression] - Transparent gzip of JSON
   *   request bodies. On by default above 1 KiB; `false` sends every body as plain JSON.
   */
  constructor(options = {}) {
    const {
      endpoint = 'https://api.amesio.com',
      apiKey = null,
      accessToken = null,
      headers = {},
      timeout = 30000,
      maxRetries = 3,
      retryBaseDelay = 500,
      compression = {},
      userAgentProducts: products = [],
      telemetryDisabled = false,
    } = options;
    const isTelemetryDisabled = Boolean(telemetryDisabled) || isTelemetryDisabledByEnvironment();
    const userAgent = isTelemetryDisabled ? {} : userAgentHeaders(Client.version, products);

    this._endpoint = endpoint;
    this._apiKey = apiKey;
    this._maxRetries = maxRetries;
    this._retryBaseDelay = retryBaseDelay;
    this._defaultHeaders = {
      ...defaultsNotIn(userAgent, headers),
      ...headers,
      ...credentialHeadersOf({
        apiKey,
        accessToken,
      }),
    };

    this._client = axios.create({
      baseURL: endpoint,
      headers: this._defaultHeaders,
      timeout,
    });

    // Before compression: request interceptors run last-installed first, so a
    // send's own credential is applied after every other one.
    installRequestCredentials(this._client);

    // On the axios instance rather than in `Command.send`, so anything sent
    // through this client is compressed the same way.
    installRequestCompression(this._client, compression);
  }

  /**
   * Send a command to the API with automatic retries.
   *
   * @param {import('./command').Command} command - The command instance to execute.
   * @param {object} [options] - Send options.
   * @param {boolean} [options.raiseOnError=true] - If true, throws typed errors on non-2xx responses.
   * @param {string} [options.apiKey] - A workspace API key for this request alone, sent as
   *   `X-API-Key` in place of the client's credential (server-side code only).
   * @param {string} [options.accessToken] - An OAuth access token for this request alone, sent as
   *   `Authorization: Bearer <token>` in place of the client's credential. A credential given here
   *   replaces the client's for this request only, retries included; headers set on the command
   *   still win. Pass `apiKey` or `accessToken`, not both: both throw, and nothing is sent.
   * @returns {Promise<import('./command').CommandResult>} The command result.
   * @throws {AmesioError} On non-2xx responses (when raiseOnError is true).
   */
  async send(command, {
    raiseOnError = true,
    apiKey,
    accessToken,
  } = {}) {
    // Resolved before the loop: every retry carries the same credential.
    const credentialHeaders = credentialHeadersOf({
      apiKey,
      accessToken,
    });
    let lastResult = null;
    // Minted before the loop: one key per call, the same on every retry.
    const extraHeaders = callHeaders(command);

    for (let attempt = 0; attempt <= this._maxRetries; attempt++) {
      const result = await command.send(this._client, extraHeaders, credentialHeaders);
      lastResult = result;

      if (result.success) {
        return result;
      }

      const status = parseInt(result.statusCode, 10);

      if (!this._isRetryable(status) || attempt === this._maxRetries) {
        break;
      }

      const delay = this._retryBaseDelay * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }

    if (raiseOnError && lastResult && !lastResult.success) {
      this._raiseForStatus(lastResult);
    }

    return lastResult;
  }

  /**
   * @param {number} statusCode
   * @returns {boolean}
   * @private
   */
  _isRetryable(statusCode) {
    return statusCode === 429 || statusCode >= 500;
  }

  /**
   * @param {import('./command').CommandResult} result
   * @private
   */
  _raiseForStatus(result) {
    const status = parseInt(result.statusCode, 10);
    if (status >= 200 && status < 300) return;

    const message = (result.body && typeof result.body === 'object')
      ? (result.body.message || '')
      : '';

    const opts = { message, statusCode: status, body: result.body };

    switch (true) {
      case status === 400: throw new ValidationError(opts);
      case status === 401: throw new UnauthorizedError(opts);
      case status === 403: throw new ForbiddenError(opts);
      case status === 404: throw new NotFoundError(opts);
      case status === 409: throw new ConflictError(opts);
      case status === 429: throw new RateLimitError(opts);
      case status >= 500: throw new ServerError(opts);
      default: throw new AmesioError(opts);
    }
  }
}

/** @type {string} */
Client.version = '1.0.0';

module.exports = { Client };
