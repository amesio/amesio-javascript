// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Command } = require('../command');

/**
 * Read the history of a booking.
 *
 * See: https://amesio.com/business/docs/api/operation/client.v1.workspaces.readBookingTimeline
 */
class ClientV1WorkspacesReadBookingTimelineCommand extends Command {
  /**
   * Create a new ClientV1WorkspacesReadBookingTimelineCommand.
   *
   * @param {object} [options] - Command options.
   * @param {object} [options.headers] - Per-request headers (an `Idempotency-Key`, say); the
   *   client's credential is sent without them.
   * @param {object} options.params - Path parameters.
   * @param {object} [options.query] - Query string parameters.
   */
  constructor(options = {}) {
    super({
      path: '/v1/workspaces/{workspaceId}/bookings/{bookingId}/timeline',
      method: 'get',
      headers: options.headers,
      params: options.params,
      query: options.query || null,
    });
  }
}

module.exports = { ClientV1WorkspacesReadBookingTimelineCommand };
