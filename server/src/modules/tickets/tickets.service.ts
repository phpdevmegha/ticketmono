import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { CreateTicketDto } from '../tickets/dto/create-ticket.dto.js';
import { ChangeStatusDto } from '../tickets/dto/change-status.dto.js';
import { AssignTicketDto } from '../tickets/dto/assign-ticket.dto.js';
import { ListTicketsQueryDto } from '../tickets/dto/list-tickets.query.dto.js';
import { HistoryService } from '../../modules/history/history.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { ALLOWED_TRANSITIONS, StatusName } from './statuses.js';
import { UsersService } from '../../modules/users/users.service.js';
import { ticketPolicy } from './ticket.policy.js';
import { dueTimes } from '../sla/sla.policy.js';
import { slaFor } from '../sla/sla.policy.js';
import type { SlaTicket } from '../sla/sla.policy.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly historyService: HistoryService,
    private readonly users: UsersService,
    private readonly notifications: NotificationsService,
  ) {}

  private get tickets() {
    return this.prisma.db.orm.public.Ticket;
  }
  private static readonly SLA_FIELDS = ['responseDueAt', 'resolutionDueAt', 'firstResponseAt', 'resolvedAt'] as const;
  private view<T extends SlaTicket>(user: AuthUser, ticket: T) {
    if (user.role === 'SUPPORT') return { ...ticket, sla: slaFor(ticket) };

    const visible: Record<string, unknown> = { ...ticket };
    for (const field of TicketsService.SLA_FIELDS) delete visible[field];
    return { ...visible, sla: null };
  }

  create(user: AuthUser, dto: CreateTicketDto) {
    return this.prisma.db.transaction(async (tx) => {
      const createdAt = new Date();
      const priority = dto.priority ?? 'MEDIUM'; 
      const ticket = await tx.orm.public.Ticket.create({
        subject: dto.subject,
        description: dto.description,
        priority,
        createdById: user.id,
        createdAt,                         // set explicitly so the due times match it exactly
        ...dueTimes(priority, createdAt),  // adds responseDueAt and resolutionDueAt
      });
      await this.historyService.record(tx, {
        ticketId: ticket.id,
        actorId: user.id,
        action: 'created',
        toValue: 'OPEN',
      });
      return this.view(user, ticket);
    });
  }

  async list(user: AuthUser, query: ListTicketsQueryDto) {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;

    let q = this.tickets as any;

    // Base scope first: clients can only see their own tickets.
    if (user.role === 'CLIENT') {
      q = q.where({ createdById: user.id });
    }

    if (query.status) {
      q = q.where({ status: query.status });
    }

    if (query.priority) {
      q = q.where({ priority: query.priority });
    }

    if (query.assigneeId) {
      const assigneeId = this.resolveAssigneeFilter(user, query.assigneeId);
      q = q.where({ assigneeId });
    }

    if (query.q && query.q.trim()) {
      const pattern = `%${this.escapeLike(query.q.trim())}%`;
      q = q.where((t: any, { fns }: any) =>
        fns.or(t.subject.ilike(pattern), t.description.ilike(pattern)),
      );
    }

    const totalResult = await q.aggregate((t: any) => ({ n: t.count() }));
    const total = Number(totalResult.n ?? 0);

    const items = await q
      .include('createdBy', (u: any) => u.select('id', 'name'))
      .include('assignee', (u: any) => u.select('id', 'name'))
      .orderBy((t: any) => t.createdAt.desc())
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all();

    return {
      items: items.map((item: SlaTicket) => this.view(user, item)),
      total,
      page,
      pageSize,
    };
  }

  private resolveAssigneeFilter(user: AuthUser, value: string): string | null {
    if (value === 'unassigned') return null;
    if (value === 'me') return user.id;
    if (!UUID_RE.test(value)) {
      throw new BadRequestException('assigneeId must be a UUID, "me", or "unassigned"');
    }
    return value;
  }

  private escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, (m) => `\\${m}`);
  }

  // Also used by other modules: throws 404 when this user may not see the ticket.
  async findOne(user: AuthUser, id: number) {
    const ticket = await this.tickets
      .where({ id })
      .include('createdBy', (u) => u.select('id', 'name', 'email'))
      .include('assignee', (u) => u.select('id', 'name'))
      .first();

    if (!ticket || !ticketPolicy.canView(user, ticket)) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  async getDetail(user: AuthUser, id: number) {
    const ticket = await this.findOne(user, id);
    return { ...this.view(user, ticket), permissions: ticketPolicy.permissions(user, ticket) };
  }

  async changeStatus(user: AuthUser, id: number, dto: ChangeStatusDto) {
    const ticket = await this.findOne(user, id);

    const allowed = ticketPolicy.nextStatuses(user, ticket);
    if (allowed.length === 0) {
      throw new ForbiddenException('You cannot change the status of this ticket');
    }

    const from = ticket.status as StatusName;
    const to = dto.status;

    if (from === to) {
      throw new BadRequestException(`Ticket is already ${to}`);
    }
    if (!allowed.includes(to)) {
      throw new BadRequestException(`Cannot move a ticket from ${from} to ${to}`);
    }

    const toKey = String(to).toUpperCase();
    const fromKey = String(from).toUpperCase();
    const patch =
      toKey === 'RESOLVED'
        ? { status: to, resolvedAt: new Date() }
        : toKey === 'IN_PROGRESS' && (fromKey === 'RESOLVED' || fromKey === 'CLOSED')
          ? { status: to, resolvedAt: null }
          : { status: to };
    return this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.Ticket.where({ id }).update(patch);
      if (!updated) throw new NotFoundException('Ticket not found');
      await this.historyService.record(tx, {
        ticketId: id,
        actorId: user.id,
        action: 'status_changed',
        fromValue: from,
        toValue: to,
      });
      await this.notifications.recordStatusChange(tx, {
        actor: user,
        ticket: {
          id,
          createdById: ticket.createdById,
          assigneeId: ticket.assigneeId ?? null,
        },
        status: to,
      });
      return this.view(user, updated);
    });
  }

  async assign(user: AuthUser, id: number, dto: AssignTicketDto) {
    const ticket = await this.findOne(user, id);

    if (!ticketPolicy.canAssign(user, ticket)) {
      throw new ForbiddenException('You cannot assign this ticket');
    }

    const assigneeId = dto.assigneeId ?? null;
    if (assigneeId === (ticket.assigneeId ?? null)) {
      throw new BadRequestException('The ticket already has this assignee');
    }

    let newName: string | null = null;
    if (assigneeId) {
      const agent = await this.users.findById(assigneeId);
      if (!agent || agent.role !== 'SUPPORT') {
        throw new BadRequestException('The assignee must be a support agent');
      }
      if (agent.id === ticket.createdById) {
        throw new BadRequestException('A ticket cannot be assigned to the person who created it');
      }
      newName = agent.name;
    }

    return this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.Ticket.where({ id }).update({ assigneeId });
      if (!updated) throw new NotFoundException('Ticket not found');
      await this.historyService.record(tx, {
        ticketId: id,
        actorId: user.id,
        action: 'assigned',
        fromValue: ticket.assignee?.name ?? null,
        toValue: newName,
      });
      await this.notifications.recordAssignment(tx, {
        actor: user,
        ticket: {
          id,
          createdById: ticket.createdById,
          assigneeId,
        },
      });
      return this.view(user, updated);
    });
  }

  async history(user: AuthUser, id: number) {
    await this.findOne(user, id); // access check first
    return this.historyService.listForTicket(id);
  }
  
}