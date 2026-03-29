import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { Client, Notification } from 'pg';
import { PubSub } from 'graphql-subscriptions';

const CHANNEL = 'chat_new_message';

export type NotifyPayload = {
  chatId: string;
  message: {
    id: string;
    chatId: string;
    userId: string;
    body: string;
    createdAt: string;
  };
};

/**
 * PostgreSQL LISTEN/NOTIFY fans out new messages to every Chat Service instance
 * so GraphQL subscriptions work behind multiple replicas without Redis.
 */
@Injectable()
export class PgNotifyService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PgNotifyService.name);
  private client: Client | null = null;

  constructor(private readonly pubSub: PubSub) {}

  async onModuleInit(): Promise<void> {
    const url =
      process.env.DATABASE_URL ?? 'postgresql://app:app@localhost:5432/chat_service';
    this.client = new Client({ connectionString: url });
    await this.client.connect();
    await this.client.query(`LISTEN ${CHANNEL}`);
    this.client.on('notification', (msg: Notification) => {
      if (!msg.payload) return;
      try {
        const data = JSON.parse(msg.payload) as NotifyPayload;
        // NOTIFY JSON leaves createdAt as a string; GraphQLISODateTime.serialize
        // expects a Date — otherwise it returns null and the subscription fails.
        const message = {
          ...data.message,
          createdAt: new Date(data.message.createdAt),
        };
        void this.pubSub.publish(`CHAT_${data.chatId}`, {
          messageAdded: message,
        });
      } catch (e) {
        this.logger.warn(`Invalid notify payload: ${String(e)}`);
      }
    });
    this.client.on('error', (err: Error) =>
      this.logger.error(`LISTEN client error: ${err.message}`),
    );
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.end();
      this.client = null;
    }
  }

  /** Separate short-lived client for pg_notify (avoids clashing with LISTEN connection). */
  static async emit(url: string, payload: NotifyPayload): Promise<void> {
    const c = new Client({ connectionString: url });
    await c.connect();
    try {
      await c.query('SELECT pg_notify($1, $2)', [
        CHANNEL,
        JSON.stringify(payload),
      ]);
    } finally {
      await c.end();
    }
  }
}
