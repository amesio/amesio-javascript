// Copyright (c) Amesio <support@amesio.com>

'use strict';

const PATH_PARAM_RE = /\{([a-zA-Z0-9]+)\}/g;

/**
 * The headers a credential travels in, lowercased. A send's own credential
 * replaces every one of them that the client set.
 */
const CREDENTIAL_HEADER_NAMES = new Set(['x-api-key', 'authorization']);

/**
 * The headers among `headers` that carry a credential, under any casing.
 *
 * @param {object} headers - The headers to read.
 * @returns {object} Those named `X-API-Key` or `Authorization`.
 */
function credentialHeadersIn(headers) {
  return Object.fromEntries(Object.entries(headers)
    .filter(([name]) => CREDENTIAL_HEADER_NAMES.has(name.toLowerCase())));
}

/**
 * Applies a send's own credential once axios has merged the client's headers
 * with the command's into one case-insensitive set: it removes every
 * `X-API-Key` and `Authorization` there, whatever set them, then adds the
 * send's credential and the command's own credential headers, the command's
 * last. Done here rather than in the config's `headers`, because axios merges
 * those by exact name first, so a client header under another casing could
 * outlive the send's. The interceptor reads only the request it is handed, so
 * concurrent sends never see each other's credential.
 *
 * Installed by the client on its axios instance; a request that carries no
 * credential of its own passes through untouched.
 *
 * @param {import('axios').AxiosInstance} broker - The client's axios instance.
 */
function installRequestCredentials(broker) {
  broker.interceptors.request.use((config) => {
    const credentialHeaders = config.amesioRequestCredential;

    if (!credentialHeaders) {
      return config;
    }

    // Off the config before the request goes out, so an error that carries the
    // config holds the credential in its headers only.
    delete config.amesioRequestCredential;

    for (const name of CREDENTIAL_HEADER_NAMES) {
      config.headers.delete(name);
    }

    for (const [name, value] of Object.entries(credentialHeaders)) {
      config.headers.set(name, value);
    }

    return config;
  });
}

/**
 * @typedef {object} CommandResult
 * @property {boolean} success - Whether the request was successful.
 * @property {string} statusCode - HTTP status code.
 * @property {object} headers - Response headers.
 * @property {*} body - Parsed response body.
 */

/**
 * @typedef {object} MultipartFieldConfig
 * @property {string} name - Field name.
 * @property {boolean} isFile - Whether the field is a file upload.
 */

/**
 * Build a FormData instance from the request body for multipart uploads.
 *
 * @param {object} body - Request body object.
 * @param {MultipartFieldConfig[]} fields - Configuration array describing which fields are file uploads.
 * @returns {FormData} A FormData instance populated with the body fields.
 */
function buildFormData(body, fields) {
  const formData = new FormData();
  const fieldMap = new Map(fields.map((f) => [f.name, f]));

  for (const [key, value] of Object.entries(body)) {
    if (value === undefined || value === null) {
      continue;
    }

    const config = fieldMap.get(key);

    if (config && config.isFile && typeof value === 'object' && 'buffer' in value) {
      const fileValue = value;
      let blob;

      if (fileValue.buffer instanceof Blob) {
        blob = fileValue.buffer;
      } else if (fileValue.buffer instanceof ArrayBuffer) {
        blob = new Blob([fileValue.buffer], { type: fileValue.mimeType });
      } else if (typeof Buffer !== 'undefined' && Buffer.isBuffer(fileValue.buffer)) {
        blob = new Blob([new Uint8Array(fileValue.buffer)], { type: fileValue.mimeType });
      } else {
        blob = new Blob([fileValue.buffer], { type: fileValue.mimeType });
      }

      formData.append(key, blob, fileValue.filename || key);
    } else {
      formData.append(key, String(value));
    }
  }

  return formData;
}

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
   * @param {string} [options.contentType] - Content type override for multipart requests.
   * @param {MultipartFieldConfig[]} [options.multipartFields] - Field configuration for multipart uploads.
   */
  constructor(options) {
    this.path = options.path;
    this.method = options.method;
    this.headers = options.headers || {};
    this.params = options.params || null;
    this.query = options.query || null;
    this.body = options.body !== undefined ? options.body : null;
    this.contentType = options.contentType;
    this.multipartFields = options.multipartFields;
  }

  /**
   * Replace path parameter placeholders with actual values.
   *
   * Each value is percent-encoded as one path segment: raw, a `/` would add a
   * segment, a `?` start the query and a `#` the fragment, so a caller-supplied
   * id could address a different endpoint than this command names.
   *
   * @returns {string} The compiled path.
   */
  _compilePath() {
    if (!this.params) {
      return this.path;
    }

    const params = this.params;
    return this.path.replace(PATH_PARAM_RE, (match, key) => {
      return params[key] !== undefined ? encodeURIComponent(String(params[key])) : match;
    });
  }

  /**
   * Execute the command against the API client.
   *
   * @param {import('axios').AxiosInstance} client - The axios instance to use.
   * @param {object} [extraHeaders={}] - Headers the client adds for this one call
   *   (the retry loop's `Idempotency-Key`); the command's own headers win.
   * @param {object} [credentialHeaders={}] - The credential header of this one call, in place
   *   of the client's; the command's own headers still win. `Client.send` passes it from its
   *   `apiKey` or `accessToken` option. The instance must carry `installRequestCredentials`.
   * @returns {Promise<CommandResult>} The command result.
   */
  async send(client, extraHeaders = {}, credentialHeaders = {}) {
    const url = this._compilePath();
    const isMultipart = this.contentType === 'multipart/form-data' && this.multipartFields && this.body;

    const response = await client.request({
      method: this.method,
      url,
      headers: {
        ...extraHeaders,
        ...this.headers,
      },
      params: this.query,
      data: isMultipart ? buildFormData(this.body, this.multipartFields) : this.body,
      validateStatus: () => true,
      // Absent unless the send named a credential, so every other request
      // keeps its shape and the client's credential.
      ...(Object.keys(credentialHeaders).length ? {
        amesioRequestCredential: {
          ...credentialHeaders,
          ...credentialHeadersIn(this.headers),
        },
      } : {}),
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
  installRequestCredentials,
};
