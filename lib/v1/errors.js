// Copyright (c) Amesio <support@amesio.com>

'use strict';

/**
 * Base error for all Amesio API errors.
 */
class AmesioError extends Error {

  /**
   * @param {object} options
   * @param {string} [options.message='']
   * @param {number} [options.statusCode=0]
   * @param {*} [options.body=null]
   */
  constructor({
    message = '', statusCode = 0, body = null, 
  } = {}) {
    super(message);
    this.name = 'AmesioError';
    this.statusCode = statusCode;
    this.body = body;
  }
}

/** Raised when the request input is invalid (400). */
class ValidationError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'ValidationError';
  }
}

/** Raised when authentication fails (401). */
class UnauthorizedError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'UnauthorizedError';
  }
}

/** Raised when the user lacks permission (403). */
class ForbiddenError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'ForbiddenError';
  }
}

/** Raised when the resource is not found (404). */
class NotFoundError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'NotFoundError';
  }
}

/** Raised when a resource conflict occurs (409). */
class ConflictError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'ConflictError';
  }
}

/** Raised when the rate limit is exceeded (429). */
class RateLimitError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'RateLimitError';
  }
}

/** Raised when the server encounters an error (5xx). */
class ServerError extends AmesioError {
  constructor(opts) {
    super(opts);
    this.name = 'ServerError';
  }
}

module.exports = {
  AmesioError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServerError,
};
