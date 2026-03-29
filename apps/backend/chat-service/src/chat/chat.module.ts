import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PubSub } from 'graphql-subscriptions';
import { Chat } from './chat.entity';
import { ChatMember } from './chat-member.entity';
import { Message } from './message.entity';
import { ChatService } from './chat.service';
import { ChatResolver } from './chat.resolver';
import { UserClientService } from './user-client.service';
import { PgNotifyService } from './pg-notify.service';

@Module({
  imports: [TypeOrmModule.forFeature([Chat, ChatMember, Message])],
  providers: [
    ChatService,
    ChatResolver,
    UserClientService,
    PgNotifyService,
    { provide: PubSub, useValue: new PubSub() },
  ],
})
export class ChatModule {}
