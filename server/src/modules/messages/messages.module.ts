import { Module } from '@nestjs/common';
import { TicketsModule } from '../../modules/tickets/tickets.module.js';
import { MessagesController } from '../messages/messages.controller.js';
import { MessagesService } from '../messages/messages.service.js';

@Module({
  imports: [TicketsModule],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}