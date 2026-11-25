// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { gzipSync, strToU8 } = require('fflate');

/**
 * Default minimum body size, in UTF-8 bytes, before a request body is gzipped.
 * Below it the gzip framing and the CPU cost more than they save.
 *
 * @type {number}
 */
const DEFAULT_COMPRESSION_THRESHOLD = 1024;

/**
 * The only request encoding the SDK emits: the one every server runtime the
 * API runs on decodes natively.
 *
 * @type {string}
 */
const COMPRESSION_ENCODING = 'gzip';

/**
 * Whether `data` is a body axios would JSON-serialize itself. Strings,
 * FormData, URLSearchParams, ArrayBuffers/typed arrays, Blobs and streams are
 * already encoded and carry their own content type, so they are left alone.
 *
 * @param {unknown} data - The request body as the caller set it.
 * @returns {boolean} True for a plain object or array.
 */
function isJsonBody(data) {
  if (data === null || typeof data !== 'object') {
    return false;
  }

  if (Array.isArray(data)) {
    return true;
  }

  if (ArrayBuffer.isView(data) || data instanceof ArrayBuffer) {
    return false;
  }

  if (typeof FormData !== 'undefined' && data instanceof FormData) {
    return false;
  }

  if (typeof URLSearchParams !== 'undefined' && data instanceof URLSearchParams) {
    return false;
  }

  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    return false;
  }

  const prototype = Object.getPrototypeOf(data);

  return prototype === Object.prototype || prototype === null;
}

/**
 * Serialize and gzip a JSON body when it is large enough to be worth it.
 *
 * @param {unknown} data - The JSON body.
 * @param {number} [threshold] - Minimum UTF-8 size, in bytes, before compressing.
 * @returns {{ body: ArrayBuffer, rawBytes: number, compressedBytes: number } | null}
 *   The compressed body with its sizes, or null under the threshold.
 */
function compressJsonBody(data, threshold = DEFAULT_COMPRESSION_THRESHOLD) {
  const raw = strToU8(JSON.stringify(data));

  if (raw.length < threshold) {
    return null;
  }

  const compressed = gzipSync(raw);
  // A copy rather than `compressed.buffer`: fflate may hand back a view over a
  // larger scratch buffer, and sending that would leak trailing garbage.
  const body = compressed.buffer.slice(
    compressed.byteOffset,
    compressed.byteOffset + compressed.byteLength
  );

  return {
    body,
    rawBytes: raw.length,
    compressedBytes: compressed.length,
  };
}

function readHeader(config, name) {
  const headers = config.headers;

  if (headers && typeof headers.get === 'function') {
    return headers.get(name);
  }

  return headers ? (headers[name] ?? headers[name.toLowerCase()]) : undefined;
}

function writeHeader(config, name, value) {
  if (config.headers && typeof config.headers.set === 'function') {
    config.headers.set(name, value);

    return;
  }

  config.headers = {
    ...(config.headers || {}),
    [name]: value,
  };
}

/**
 * The axios request interceptor: gzips a JSON body over the threshold and
 * labels it `Content-Encoding: gzip`. It runs before axios's own
 * `transformRequest`, which forwards an ArrayBuffer untouched.
 *
 * Responses need no counterpart — every transport negotiates and decodes
 * response compression itself — and nothing here sets `Accept-Encoding`:
 * browsers forbid it and some HTTP stacks stop decoding transparently the
 * moment a caller supplies it.
 *
 * @param {{ threshold?: number }} [options] - Threshold override.
 * @returns {(config: object) => object} The interceptor.
 */
function createCompressionInterceptor(options = {}) {
  const threshold = options.threshold ?? DEFAULT_COMPRESSION_THRESHOLD;

  return (config) => {
    if (!isJsonBody(config.data)) {
      return config;
    }

    if (readHeader(config, 'Content-Encoding')) {
      return config;
    }

    const compressed = compressJsonBody(config.data, threshold);

    if (!compressed) {
      return config;
    }

    config.data = compressed.body;
    writeHeader(config, 'Content-Type', 'application/json');
    writeHeader(config, 'Content-Encoding', COMPRESSION_ENCODING);

    return config;
  };
}

/**
 * Install transparent request-body compression on an axios instance.
 *
 * @param {import('axios').AxiosInstance} broker - The axios instance the client sends through.
 * @param {{ threshold?: number } | false} [options] - `false` opts out entirely.
 * @returns {() => void} Removes the interceptor again.
 */
function installRequestCompression(broker, options = {}) {
  if (options === false) {
    return () => undefined;
  }

  const id = broker.interceptors.request.use(createCompressionInterceptor(options));

  return () => {
    broker.interceptors.request.eject(id);
  };
}

module.exports = {
  DEFAULT_COMPRESSION_THRESHOLD,
  COMPRESSION_ENCODING,
  isJsonBody,
  compressJsonBody,
  createCompressionInterceptor,
  installRequestCompression,
};
