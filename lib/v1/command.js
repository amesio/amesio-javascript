// Copyright (c) Amesio <support@amesio.com>

'use strict';

const PATH_PARAM_RE = /\{([a-zA-Z0-9]+)\}/g;

/**
 * @typedef {object} CommandResult
 * @property {boolean} success - Whether the request was successful.
 * @property {string} statusCode - HTTP status code.
 * @property {object} headers - Response headers.
 * @property {*} body - Parsed response body.
 */

/**
 * Base command class for API requests.
 * Encapsulates an API request with typed input and HTTP transport logic.
 */
class Command {

  /**
   * Create a new Command.
   *
   * @param {object} options - Command options.
   * @param {string} options.path - URL path template.
   * @param {string} options.method - HTTP method.
   * @param {object} [options.headers={}] - Request headers.
   * @param {object} [options.params] - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   * @param {*} [options.body] - Request body.
   */
  constructor(options) {
    this.path = options.path;
    this.method = options.method;
    this.headers = options.headers || {};
    this.params = options.params || null;
    this.query = options.query || null;
    this.body = options.body === undefined ? null : options.body;
  }

  /**
   * Replace path parameter placeholders with actual values.
   *
   * @returns {string} The compiled path.
   */
  _compilePath() {
    if (!this.params) {
      return this.path;
    }

    const params = this.params;
    return this.path.replaceAll(PATH_PARAM_RE, (match, key) => {
      return params[key] === undefined ? match : String(params[key]);
    });
  }

  /**
   * Execute the command against the API client.
   *
   * @param {import('axios').AxiosInstance} client - The axios instance to use.
   * @returns {Promise<CommandResult>} The command result.
   */
  async send(client) {
    const url = this._compilePath();

    const response = await client.request({
      method: this.method,
      url,
      headers: this.headers,
      params: this.query,
      data: this.body,
      validateStatus: () => true,
    });

    const success = response.status >= 200 && response.status < 300;

    return {
      success,
      statusCode: String(response.status),
      headers: response.headers,
      body: response.data,
    };
  }
}

module.exports = {
  Command, 
};
