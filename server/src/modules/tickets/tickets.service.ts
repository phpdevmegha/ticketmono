import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { CreateTicketDto } from '../tickets/dto/create-ticket.dto.js';
import { ChangeStatusDto } from '../tickets/dto/change-status.dto.js';
import { AssignTicketDto } from '../tickets/dto/assign-ticket.dto.js';
import { HistoryService } from '../../modules/history/history.service.js';
import { ALLOWED_TRANSITIONS, StatusName } from './statuses.js';
import { UsersService } from '../../modules/users/users.service.js';
import { ticketPolicy } from './ticket.policy.js';

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly historyService: HistoryService,
    private readonly users: UsersService,
  ) {}

  private get tickets() {
    return this.prisma.db.orm.public.Ticket;
  }

  create(user: AuthUser, dto: CreateTicketDto) {
    return this.prisma.db.transaction(async (tx) => {
      const ticket = await tx.orm.public.Ticket.create({
        subject: dto.subject,
        description: dto.description,
        priority: dto.priority ?? 'MEDIUM',
        createdById: user.id,
      });
      await this.historyService.record(tx, {
        ticketId: ticket.id,
        actorId: user.id,
        action: 'created',
        toValue: 'OPEN',
      });
      return ticket;
    });
  }

  async list(user: AuthUser) {
    if (user.role === 'CLIENT') {
      return this.tickets
        .where({ createdById: user.id })
        .include('createdBy', (u) => u.select('id', 'name'))
        .include('assignee', (u) => u.select('id', 'name'))
        .orderBy((t) => t.createdAt.desc())
        .all();
    }
    return this.tickets
      .include('createdBy', (u) => u.select('id', 'name'))
      .include('assignee', (u) => u.select('id', 'name'))
      .orderBy((t) => t.createdAt.desc())
      .all();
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
    return { ...ticket, permissions: ticketPolicy.permissions(user, ticket) };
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

    return this.prisma.db.transaction(async (tx) => {
      const updated = await tx.orm.public.Ticket.where({ id }).update({ status: to });
      await this.historyService.record(tx, {
        ticketId: id,
        actorId: user.id,
        action: 'status_changed',
        fromValue: from,
        toValue: to,
      });
      return updated;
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
      await this.historyService.record(tx, {
        ticketId: id,
        actorId: user.id,
        action: 'assigned',
        fromValue: ticket.assignee?.name ?? null,
        toValue: newName,
      });
      return updated;
    });
  }

  async history(user: AuthUser, id: number) {
    await this.findOne(user, id); // access check first
    return this.historyService.listForTicket(id);
  }
}