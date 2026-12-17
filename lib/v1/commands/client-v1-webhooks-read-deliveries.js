// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * List the delivery history of a webhook subscription (paginated).
 *
 * See: https://amesio.com/business/docs/api/operation/client.v1.webhooks.listWebhookDeliveries
 */
class ClientV1WebhooksReadDeliveriesCommand extends Command {
  /**
   * Create a new ClientV1WebhooksReadDeliveriesCommand.
   *
   * @param {object} [options] - Command options.
   * @param {object} [options.headers] - Per-request headers (an `Idempotency-Key`, say); the
   *   client's credential is sent without them.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options = {}) {
    super({
      path: '/v1/integrations/webhooks/{webhookId}/deliveries',
      method: 'get',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = { ClientV1WebhooksReadDeliveriesCommand };
