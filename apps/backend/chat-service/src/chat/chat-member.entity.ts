import {
  Entity,
  PrimaryColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
} from 'typeorm';
import { Chat } from './chat.entity';

@Entity('chat_members')
export class ChatMember {
  @PrimaryColumn('uuid')
  chatId: string;

  @PrimaryColumn('uuid')
  userId: string;

  @ManyToOne(() => Chat, (c) => c.members, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'chatId' })
  chat: Chat;

  @CreateDateColumn()
  joinedAt: Date;
}
