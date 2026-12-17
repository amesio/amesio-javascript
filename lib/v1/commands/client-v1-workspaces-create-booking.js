// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * Book a service for a client.
 *
 * See: https://amesio.com/business/docs/api/operation/client.v1.workspaces.createWorkspaceBooking
 */
class ClientV1WorkspacesCreateBookingCommand extends Command {
  /**
   * Create a new ClientV1WorkspacesCreateBookingCommand.
   *
   * @param {object} [options] - Command options.
   * @param {object} [options.headers] - Per-request headers (an `Idempotency-Key`, say); the
   *   client's credential is sent without them.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   * @param {*} [options.body] - Request body.
   */
  constructor(options = {}) {
    super({
      path: '/v1/workspaces/{workspaceId}/bookings',
      method: 'post',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
      body: options.body || null,
    });
  }
}

module.exports = { ClientV1WorkspacesCreateBookingCommand };
