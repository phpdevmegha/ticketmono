import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { TicketsService } from '../tickets/tickets.service.js';
import type { AuthUser } from '../../common/decorators/roles.decorator.js';
import { CreateMessageDto } from './dto/create-message.dto.js';
import { countsAsFirstResponse } from '../sla/sla.policy.js';
import { NotificationsService } from '../notifications/notifications.service.js';

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tickets: TicketsService,
    private readonly notifications: NotificationsService,
  ) {}

  private get messages() {
    return this.prisma.db.orm.public.TicketMessage;
  }

  async list(user: AuthUser, ticketId: number) {
    await this.tickets.findOne(user, ticketId); // 404 if this user may not see the ticket

    if (user.role === 'CLIENT') {
      // Internal notes never reach a client.
      return this.messages
        .where({ ticketId, isInternal: false })
        .include('author', (u) => u.select('id', 'name'))
        .orderBy((m) => m.createdAt.asc())
        .all();
    }
    return this.messages
      .where({ ticketId })
      .include('author', (u) => u.select('id', 'name'))
      .orderBy((m) => m.createdAt.asc())
      .all();
  }

  async add(user: AuthUser, ticketId: number, dto: CreateMessageDto) {
    const ticket = await this.tickets.findOne(user, ticketId);

    if (ticket.status === 'CLOSED') {
      throw new BadRequestException('This ticket is closed');
    }
    if (dto.isInternal && user.role !== 'SUPPORT') {
      throw new ForbiddenException('Only support can add internal notes');
    }

    const isInternal = dto.isInternal ?? false;

    return this.prisma.db.transaction(async (tx) => {
      const message = await tx.orm.public.TicketMessage.create({
        ticketId,
        authorId: user.id,
        body: dto.body,
        isInternal,
      });

      // The first public reply from support stops the response timer.
      if (countsAsFirstResponse(user, ticket, isInternal)) {
        await tx.orm.public.Ticket.where({ id: ticketId }).update({ firstResponseAt: new Date() });
      }

      await this.notifications.recordMessage(tx, {
        actor: user,
        ticket: {
          id: ticketId,
          createdById: ticket.createdById,
          assigneeId: ticket.assigneeId ?? null,
        },
        isInternal,
      });

      return message;
    });
  }
}
