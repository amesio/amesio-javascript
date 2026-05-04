// Copyright (c) Amesio <support@amesio.com>

'use strict';

const {
  Command, 
} = require('../command');

/**
 * Get the authenticated user identity.
 *
 * See: https://amesio.com/documentation/api/operation/v1-users-whoami
 */
class UsersWhoamiCommand extends Command {

  /**
   * Create a new UsersWhoamiCommand.
   *
   * @param {object} options - Command options.
   * @param {object} options.headers - Request headers including authorization.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options) {
    super({
      path: '/v1/whoami',
      method: 'get',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = {
  UsersWhoamiCommand, 
};
