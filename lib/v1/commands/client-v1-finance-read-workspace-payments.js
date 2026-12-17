// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * List a workspace's payments (paginated).
 *
 * See: https://amesio.com/business/docs/api/operation/client.v1.finance.listWorkspacePayments
 */
class ClientV1FinanceReadWorkspacePaymentsCommand extends Command {
  /**
   * Create a new ClientV1FinanceReadWorkspacePaymentsCommand.
   *
   * @param {object} [options] - Command options.
   * @param {object} [options.headers] - Per-request headers (an `Idempotency-Key`, say); the
   *   client's credential is sent without them.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options = {}) {
    super({
      path: '/v1/workspaces/{workspaceId}/payments',
      method: 'get',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = { ClientV1FinanceReadWorkspacePaymentsCommand };
