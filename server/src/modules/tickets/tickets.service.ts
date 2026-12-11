import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { CreateTicketDto } from '../tickets/dto/create-ticket.dto.js';
import { ChangeStatusDto } from '../tickets/dto/change-status.dto.js';
import { HistoryService } from '../../modules/history/history.service.js';
import { ALLOWED_TRANSITIONS, StatusName } from './statuses.js';

@Injectable()
export class TicketsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly historyService: HistoryService,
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
        .orderBy((t) => t.createdAt.desc())
        .all();
    }
    return this.tickets
      .include('createdBy', (u) => u.select('id', 'name'))
      .orderBy((t) => t.createdAt.desc())
      .all();
  }

  // Used by other modules too: throws 404 when this user may not see the ticket.
  async findOne(user: AuthUser, id: number) {
    const ticket = await this.tickets
      .where({ id })
      .include('createdBy', (u) => u.select('id', 'name', 'email'))
      .first();

    if (!ticket || (user.role === 'CLIENT' && ticket.createdById !== user.id)) {
      throw new NotFoundException('Ticket not found');
    }
    return ticket;
  }

  // The detail response also tells the UI which statuses this user may pick next.
  async getDetail(user: AuthUser, id: number) {
    const ticket = await this.findOne(user, id);
    return { ...ticket, nextStatuses: this.nextStatuses(user, ticket) };
  }

  nextStatuses(user: AuthUser, ticket: { status: string; createdById: string }): StatusName[] {
    if (user.role !== 'SUPPORT' || ticket.createdById === user.id) return [];
    return ALLOWED_TRANSITIONS[ticket.status as StatusName] ?? [];
  }

  async changeStatus(user: AuthUser, id: number, dto: ChangeStatusDto) {
    const ticket = await this.findOne(user, id);

    if (ticket.createdById === user.id) {
      throw new ForbiddenException('You cannot change the status of a ticket you created');
    }

    const from = ticket.status as StatusName;
    const to = dto.status;

    if (from === to) {
      throw new BadRequestException(`Ticket is already ${to}`);
    }
    if (!ALLOWED_TRANSITIONS[from]?.includes(to)) {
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

  async history(user: AuthUser, id: number) {
    await this.findOne(user, id); // access check first
    return this.historyService.listForTicket(id);
  }
}