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
   */
  constructor(options = {}) {
    const {
      endpoint = 'https://api.amesio.com',
      apiKey = null,
      headers = {},
      timeout = 30_000,
      maxRetries = 3,
      retryBaseDelay = 500,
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
  async send(command, {
    raiseOnError = true, 
  } = {}) {
    let lastResult = null;

    for (let attempt = 0; attempt <= this._maxRetries; attempt++) {
      const result = await command.send(this._client);
      lastResult = result;

      if (result.success) {
        return result;
      }

      const status = Number.parseInt(result.statusCode, 10);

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
    const status = Number.parseInt(result.statusCode, 10);
    if (status >= 200 && status < 300) return;

    const message = (result.body && typeof result.body === 'object')
      ? (result.body.message || '')
      : '';

    const opts = {
      message,
      statusCode: status,
      body: result.body, 
    };

    switch (true) {
      case status === 400: { throw new ValidationError(opts);
      }
      case status === 401: { throw new UnauthorizedError(opts);
      }
      case status === 403: { throw new ForbiddenError(opts);
      }
      case status === 404: { throw new NotFoundError(opts);
      }
      case status === 409: { throw new ConflictError(opts);
      }
      case status === 429: { throw new RateLimitError(opts);
      }
      case status >= 500: { throw new ServerError(opts);
      }
      default: { throw new AmesioError(opts);
      }
    }
  }
}

/** @type {string} */
Client.version = '__VERSION__';

module.exports = {
  Client, 
};
