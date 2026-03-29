import {
  Resolver,
  Query,
  Mutation,
  Subscription,
  Args,
  ID,
} from '@nestjs/graphql';
import { PubSub } from 'graphql-subscriptions';
import { ChatService } from './chat.service';
import { ChatType } from './chat.type';
import { MessageType } from './message.type';
import { ChatMemberType } from './chat-member.type';
import {
  CreateChatInput,
  JoinChatInput,
  SendMessageInput,
} from './inputs';

@Resolver(() => ChatType)
export class ChatResolver {
  constructor(
    private readonly chatService: ChatService,
    private readonly pubSub: PubSub,
  ) {}

  @Mutation(() => ChatType)
  createChat(@Args('input', { nullable: true }) input?: CreateChatInput) {
    return this.chatService.createChat(input?.title);
  }

  @Mutation(() => ChatMemberType)
  joinChat(@Args('input') input: JoinChatInput) {
    return this.chatService.joinChat(input.chatId, input.userId);
  }

  @Mutation(() => MessageType)
  async sendMessage(@Args('input') input: SendMessageInput) {
    return this.chatService.sendMessage(
      input.chatId,
      input.userId,
      input.body,
    );
  }

  @Query(() => [ChatType])
  chats() {
    return this.chatService.listChats();
  }

  @Query(() => [MessageType])
  chatMessages(@Args('chatId', { type: () => ID }) chatId: string) {
    return this.chatService.listMessages(chatId);
  }

  @Subscription(() => MessageType, {
    filter: (
      payload: { messageAdded: MessageType },
      variables: { chatId: string },
    ) => payload.messageAdded.chatId === variables.chatId,
  })
  // AI-assisted: NestJS subscription resolver wiring with graphql-ws + PubSub filter
  messageAdded(@Args('chatId', { type: () => ID }) chatId: string) {
    return this.pubSub.asyncIterator(`CHAT_${chatId}`);
  }
}
