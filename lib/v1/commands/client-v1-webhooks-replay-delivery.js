// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * Send a past delivery to the subscription again.
 *
 * See: https://amesio.com/business/docs/api/operation/client.v1.webhooks.replayWebhookDelivery
 */
class ClientV1WebhooksReplayDeliveryCommand extends Command {
  /**
   * Create a new ClientV1WebhooksReplayDeliveryCommand.
   *
   * @param {object} [options] - Command options.
   * @param {object} [options.headers] - Per-request headers (an `Idempotency-Key`, say); the
   *   client's credential is sent without them.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options = {}) {
    super({
      path: '/v1/integrations/webhooks/{webhookId}/deliveries/{deliveryId}/replay',
      method: 'post',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = { ClientV1WebhooksReplayDeliveryCommand };
