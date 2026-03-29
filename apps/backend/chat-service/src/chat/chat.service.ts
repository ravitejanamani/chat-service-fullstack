import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Chat } from './chat.entity';
import { ChatMember } from './chat-member.entity';
import { Message } from './message.entity';
import { UserClientService } from './user-client.service';
import { PgNotifyService, NotifyPayload } from './pg-notify.service';

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(Chat)
    private readonly chats: Repository<Chat>,
    @InjectRepository(ChatMember)
    private readonly members: Repository<ChatMember>,
    @InjectRepository(Message)
    private readonly messages: Repository<Message>,
    private readonly userClient: UserClientService,
  ) {}

  private dbUrl(): string {
    return (
      process.env.DATABASE_URL ??
      'postgresql://app:app@localhost:5432/chat_service'
    );
  }

  async createChat(title?: string): Promise<Chat> {
    const chat = this.chats.create({ title: title?.trim() || 'General' });
    return this.chats.save(chat);
  }

  async listChats(): Promise<Chat[]> {
    return this.chats.find({ order: { createdAt: 'DESC' } });
  }

  async joinChat(chatId: string, userId: string): Promise<ChatMember> {
    await this.userClient.assertUserExists(userId);
    const chat = await this.chats.findOne({ where: { id: chatId } });
    if (!chat) throw new NotFoundException('Chat not found');
    const existing = await this.members.findOne({
      where: { chatId, userId },
    });
    if (existing) return existing;
    const row = this.members.create({ chatId, userId });
    return this.members.save(row);
  }

  async assertMember(chatId: string, userId: string): Promise<void> {
    const m = await this.members.findOne({ where: { chatId, userId } });
    if (!m) throw new ForbiddenException('Not a member of this chat');
  }

  async listMessages(chatId: string): Promise<Message[]> {
    return this.messages.find({
      where: { chatId },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  async sendMessage(
    chatId: string,
    userId: string,
    body: string,
  ): Promise<Message> {
    await this.assertMember(chatId, userId);
    const chat = await this.chats.findOne({ where: { id: chatId } });
    if (!chat) throw new NotFoundException('Chat not found');
    const msg = this.messages.create({ chatId, userId, body });
    const saved = await this.messages.save(msg);
    const payload: NotifyPayload = {
      chatId,
      message: {
        id: saved.id,
        chatId: saved.chatId,
        userId: saved.userId,
        body: saved.body,
        createdAt: saved.createdAt.toISOString(),
      },
    };
    await PgNotifyService.emit(this.dbUrl(), payload);
    return saved;
  }
}
