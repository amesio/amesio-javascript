// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * Get the authenticated user identity.
 *
 * See: https://amesio.com/documentation/api/operation/client.v1.users.whoAmI
 */
class ClientV1UsersWhoamiCommand extends Command {
  /**
   * Create a new ClientV1UsersWhoamiCommand.
   *
   * @param {object} options - Command options.
   * @param {object} options.headers - Request headers including authorization.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options) {
    super({
      path: '/v1/auth/whoami',
      method: 'get',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = { ClientV1UsersWhoamiCommand };
