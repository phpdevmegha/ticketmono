import { Module } from '@nestjs/common';
import { TicketsModule } from '../tickets/tickets.module.js';
import { MessagesController } from './messages.controller.js';
import { MessagesService } from './messages.service.js';

@Module({
  imports: [TicketsModule],
  controllers: [MessagesController],
  providers: [MessagesService],
})
export class MessagesModule {}
