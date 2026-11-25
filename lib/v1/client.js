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

/**
 * HTTP client for communicating with the Amesio API.
 */
class Client {
  /**
   * Create a new Client with the given configuration options.
   *
   * @param {object} options - Client configuration options.
   * @param {string} [options.endpoint='https://api.amesio.com'] - Base URL for the API.
   * @param {string|null} [options.apiKey=null] - API key for authentication (added as Bearer token).
   * @param {object} [options.headers={}] - Default headers to include in every request.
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
      headers = {},
      timeout = 30000,
      maxRetries = 3,
      retryBaseDelay = 500,
      compression = {},
    } = options;

    this._endpoint = endpoint;
    this._apiKey = apiKey;
    this._maxRetries = maxRetries;
    this._retryBaseDelay = retryBaseDelay;
    this._defaultHeaders = {
      ...headers,
      'X-User-Agent': `@amesio/javascript@${Client.version}`,
    };

    if (apiKey) {
      this._defaultHeaders['authorization'] = `Bearer ${apiKey}`;
    }

    this._client = axios.create({
      baseURL: endpoint,
      headers: this._defaultHeaders,
      timeout,
    });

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
   * @returns {Promise<import('./command').CommandResult>} The command result.
   * @throws {AmesioError} On non-2xx responses (when raiseOnError is true).
   */
  async send(command, { raiseOnError = true } = {}) {
    let lastResult = null;
    // Minted before the loop: one key per call, the same on every retry.
    const extraHeaders = callHeaders(command);

    for (let attempt = 0; attempt <= this._maxRetries; attempt++) {
      const result = await command.send(this._client, extraHeaders);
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
Client.version = '__VERSION__';

module.exports = { Client };
