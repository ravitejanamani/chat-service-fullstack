import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import { ChatModule } from './chat/chat.module';
import { Chat } from './chat/chat.entity';
import { ChatMember } from './chat/chat-member.entity';
import { Message } from './chat/message.entity';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      url: process.env.DATABASE_URL ?? 'postgresql://app:app@localhost:5432/chat_service',
      entities: [Chat, ChatMember, Message],
      synchronize: process.env.TYPEORM_SYNCHRONIZE !== 'false',
    }),
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: join(process.cwd(), 'src/schema.gql'),
      sortSchema: true,
      subscriptions: {
        'graphql-ws': true,
      },
    }),
    ChatModule,
  ],
})
export class AppModule {}
