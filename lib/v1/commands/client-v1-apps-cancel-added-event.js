// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * Cancel an event the app added.
 *
 * See: https://amesio.com/business/docs/api/operation/client.v1.apps.cancelAddedEvent
 */
class ClientV1AppsCancelAddedEventCommand extends Command {
  /**
   * Create a new ClientV1AppsCancelAddedEventCommand.
   *
   * @param {object} [options] - Command options.
   * @param {object} [options.headers] - Per-request headers (an `Idempotency-Key`, say); the
   *   client's credential is sent without them.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options = {}) {
    super({
      path: '/v1/apps/added-events/{externalRef}',
      method: 'delete',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = { ClientV1AppsCancelAddedEventCommand };
