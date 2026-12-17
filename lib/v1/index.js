// Copyright (c) Amesio <support@amesio.com>

'use strict';

const { Client } = require('./client');
const { Command } = require('./command');
const {
  AmesioError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServerError,
} = require('./errors');
const { ClientV1AppsCancelAddedEventCommand } = require('./commands/client-v1-apps-cancel-added-event');
const { ClientV1AppsUpdateAddedEventCommand } = require('./commands/client-v1-apps-update-added-event');
const { ClientV1EventsCreateEventCommand } = require('./commands/client-v1-events-create-event');
const { ClientV1EventsCreateEventInviteCommand } = require('./commands/client-v1-events-create-event-invite');
const { ClientV1FinanceReadInvoiceSummaryCommand } = require('./commands/client-v1-finance-read-invoice-summary');
const { ClientV1FinanceReadInvoiceSummariesCommand } = require('./commands/client-v1-finance-read-invoice-summaries');
const { ClientV1FinanceReadWorkspacePaymentsCommand } = require('./commands/client-v1-finance-read-workspace-payments');
const { ClientV1StaffReadTimeOffCommand } = require('./commands/client-v1-staff-read-time-off');
const { ClientV1StaffRemoveTimeOffCommand } = require('./commands/client-v1-staff-remove-time-off');
const { ClientV1StaffUpsertTimeOffCommand } = require('./commands/client-v1-staff-upsert-time-off');
const { ClientV1UsersWhoamiCommand } = require('./commands/client-v1-users-whoami');
const { ClientV1WebhooksCreateOneCommand } = require('./commands/client-v1-webhooks-create-one');
const { ClientV1WebhooksDeleteOneCommand } = require('./commands/client-v1-webhooks-delete-one');
const { ClientV1WebhooksReadOneCommand } = require('./commands/client-v1-webhooks-read-one');
const { ClientV1WebhooksReadDeliveriesCommand } = require('./commands/client-v1-webhooks-read-deliveries');
const { ClientV1WebhooksReadManyCommand } = require('./commands/client-v1-webhooks-read-many');
const { ClientV1WebhooksReplayDeliveryCommand } = require('./commands/client-v1-webhooks-replay-delivery');
const { ClientV1WebhooksRotateSecretCommand } = require('./commands/client-v1-webhooks-rotate-secret');
const { ClientV1WebhooksTestOneCommand } = require('./commands/client-v1-webhooks-test-one');
const { ClientV1WebhooksUpdateOneCommand } = require('./commands/client-v1-webhooks-update-one');
const { ClientV1WorkspacesApproveBookingCommand } = require('./commands/client-v1-workspaces-approve-booking');
const { ClientV1WorkspacesArchiveClientCommand } = require('./commands/client-v1-workspaces-archive-client');
const { ClientV1WorkspacesCancelBookingCommand } = require('./commands/client-v1-workspaces-cancel-booking');
const { ClientV1WorkspacesCheckInBookingCommand } = require('./commands/client-v1-workspaces-check-in-booking');
const { ClientV1WorkspacesCreateBookingCommand } = require('./commands/client-v1-workspaces-create-booking');
const { ClientV1WorkspacesCreateClientCommand } = require('./commands/client-v1-workspaces-create-client');
const { ClientV1WorkspacesReadOneCommand } = require('./commands/client-v1-workspaces-read-one');
const { ClientV1WorkspacesListServiceTypesCommand } = require('./commands/client-v1-workspaces-list-service-types');
const { ClientV1WorkspacesReadWorkspaceBookingsCommand } = require('./commands/client-v1-workspaces-read-workspace-bookings');
const { ClientV1WorkspacesReadClientBookingsCommand } = require('./commands/client-v1-workspaces-read-client-bookings');
const { ClientV1WorkspacesListClientsCommand } = require('./commands/client-v1-workspaces-list-clients');
const { ClientV1WorkspacesListSlotsCommand } = require('./commands/client-v1-workspaces-list-slots');
const { ClientV1WorkspacesReadWorkspaceStaffCommand } = require('./commands/client-v1-workspaces-read-workspace-staff');
const { ClientV1WorkspacesMarkNoShowCommand } = require('./commands/client-v1-workspaces-mark-no-show');
const { ClientV1WorkspacesReadBookingTimelineCommand } = require('./commands/client-v1-workspaces-read-booking-timeline');
const { ClientV1WorkspacesReadServiceTypeCommand } = require('./commands/client-v1-workspaces-read-service-type');
const { ClientV1WorkspacesReadWorkspaceBookingCommand } = require('./commands/client-v1-workspaces-read-workspace-booking');
const { ClientV1WorkspacesReadClientCommand } = require('./commands/client-v1-workspaces-read-client');
const { ClientV1WorkspacesRejectBookingCommand } = require('./commands/client-v1-workspaces-reject-booking');
const { ClientV1WorkspacesRescheduleBookingCommand } = require('./commands/client-v1-workspaces-reschedule-booking');
const { ClientV1WorkspacesUpdateClientCommand } = require('./commands/client-v1-workspaces-update-client');
const { ClientV1WorkspacesUpsertClientCommand } = require('./commands/client-v1-workspaces-upsert-client');

module.exports = {
  Client,
  Command,
  AmesioError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  RateLimitError,
  ServerError,
  ClientV1AppsCancelAddedEventCommand,
  ClientV1AppsUpdateAddedEventCommand,
  ClientV1EventsCreateEventCommand,
  ClientV1EventsCreateEventInviteCommand,
  ClientV1FinanceReadInvoiceSummaryCommand,
  ClientV1FinanceReadInvoiceSummariesCommand,
  ClientV1FinanceReadWorkspacePaymentsCommand,
  ClientV1StaffReadTimeOffCommand,
  ClientV1StaffRemoveTimeOffCommand,
  ClientV1StaffUpsertTimeOffCommand,
  ClientV1UsersWhoamiCommand,
  ClientV1WebhooksCreateOneCommand,
  ClientV1WebhooksDeleteOneCommand,
  ClientV1WebhooksReadOneCommand,
  ClientV1WebhooksReadDeliveriesCommand,
  ClientV1WebhooksReadManyCommand,
  ClientV1WebhooksReplayDeliveryCommand,
  ClientV1WebhooksRotateSecretCommand,
  ClientV1WebhooksTestOneCommand,
  ClientV1WebhooksUpdateOneCommand,
  ClientV1WorkspacesApproveBookingCommand,
  ClientV1WorkspacesArchiveClientCommand,
  ClientV1WorkspacesCancelBookingCommand,
  ClientV1WorkspacesCheckInBookingCommand,
  ClientV1WorkspacesCreateBookingCommand,
  ClientV1WorkspacesCreateClientCommand,
  ClientV1WorkspacesReadOneCommand,
  ClientV1WorkspacesListServiceTypesCommand,
  ClientV1WorkspacesReadWorkspaceBookingsCommand,
  ClientV1WorkspacesReadClientBookingsCommand,
  ClientV1WorkspacesListClientsCommand,
  ClientV1WorkspacesListSlotsCommand,
  ClientV1WorkspacesReadWorkspaceStaffCommand,
  ClientV1WorkspacesMarkNoShowCommand,
  ClientV1WorkspacesReadBookingTimelineCommand,
  ClientV1WorkspacesReadServiceTypeCommand,
  ClientV1WorkspacesReadWorkspaceBookingCommand,
  ClientV1WorkspacesReadClientCommand,
  ClientV1WorkspacesRejectBookingCommand,
  ClientV1WorkspacesRescheduleBookingCommand,
  ClientV1WorkspacesUpdateClientCommand,
  ClientV1WorkspacesUpsertClientCommand,
};
