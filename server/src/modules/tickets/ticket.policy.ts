import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { ALLOWED_TRANSITIONS } from './statuses.js';
import type { StatusName } from './statuses.js';

type PolicyTicket = { status: string; createdById: string };

// Pure functions: no database and no framework, so they are easy to test in Phase 6.
export const ticketPolicy = {
  canView(user: AuthUser, ticket: PolicyTicket): boolean {
    return user.role === 'SUPPORT' || ticket.createdById === user.id;
  },

  nextStatuses(user: AuthUser, ticket: PolicyTicket): StatusName[] {
    const status = ticket.status as StatusName;
    const isCreator = ticket.createdById === user.id;

    if (user.role === 'SUPPORT') {
      return isCreator ? [] : (ALLOWED_TRANSITIONS[status] ?? []);
    }
    // A client may verify the fix on their own resolved ticket.
    if (isCreator && status === 'RESOLVED') return ['CLOSED', 'IN_PROGRESS'];
    return [];
  },

  canAssign(user: AuthUser, ticket: PolicyTicket): boolean {
    return user.role === 'SUPPORT' && ticket.createdById !== user.id && ticket.status !== 'CLOSED';
  },

  canAddInternalNote(user: AuthUser): boolean {
    return user.role === 'SUPPORT';
  },

  canReply(ticket: PolicyTicket): boolean {
    return ticket.status !== 'CLOSED';
  },

  // Everything the UI needs, sent along with the ticket.
  permissions(user: AuthUser, ticket: PolicyTicket) {
    return {
      nextStatuses: this.nextStatuses(user, ticket),
      canAssign: this.canAssign(user, ticket),
      canAddInternalNote: this.canAddInternalNote(user),
    };
  },
};