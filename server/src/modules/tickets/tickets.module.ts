import { Module } from '@nestjs/common';
import { HistoryModule } from '../history/history.module.js'
import { TicketsController } from './tickets.controller.js';
import { TicketsService } from './tickets.service.js';
import { UsersModule } from '../users/users.module.js';

@Module({
  imports: [HistoryModule, UsersModule],
  controllers: [TicketsController],
  providers: [TicketsService],
  exports: [TicketsService],
})
export class TicketsModule {}