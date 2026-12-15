import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { UsersModule } from './modules/users/users.module.js';
import { TicketsModule } from './modules/tickets/tickets.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HistoryModule } from './modules/history/history.module.js';
import { MessagesModule } from './modules/messages/messages.module.js';
import { AttachmentsModule } from './modules/attachments/attachments.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    UsersModule,
    AuthModule,
    HistoryModule,
    TicketsModule,
    MessagesModule,
    AttachmentsModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}