import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { UserClientService } from '../src/chat/user-client.service';

/**
 * End-to-end GraphQL flow: create chat → join (mocked user) → send message → read history in order.
 * Requires PostgreSQL with database `chat_service` (see docker-compose postgres + init.sql).
 */
describe('Chat flow (e2e)', () => {
  let app: INestApplication;
  const userId = '11111111-1111-4111-8111-111111111111';

  jest.setTimeout(60_000);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(UserClientService)
      .useValue({
        assertUserExists: async (id: string) => {
          if (id !== userId) throw new Error('unexpected user in test');
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('sends and lists messages in chronological order', async () => {
    const server = app.getHttpServer();

    const createRes = await request(server)
      .post('/graphql')
      .send({
        query: `mutation { createChat { id } }`,
      })
      .expect(200);

    expect(createRes.body.errors).toBeUndefined();
    const chatId: string = createRes.body.data.createChat.id;

    const joinRes = await request(server)
      .post('/graphql')
      .send({
        query: `mutation Join($input: JoinChatInput!) {
          joinChat(input: $input) { chatId userId }
        }`,
        variables: { input: { chatId, userId } },
      })
      .expect(200);

    expect(joinRes.body.errors).toBeUndefined();

    const bodies = ['first', 'second', 'third'];
    for (const body of bodies) {
      const sendRes = await request(server)
        .post('/graphql')
        .send({
          query: `mutation Send($input: SendMessageInput!) {
            sendMessage(input: $input) { id body }
          }`,
          variables: {
            input: { chatId, userId, body },
          },
        })
        .expect(200);
      expect(sendRes.body.errors).toBeUndefined();
    }

    const listRes = await request(server)
      .post('/graphql')
      .send({
        query: `query Ms($chatId: ID!) {
          chatMessages(chatId: $chatId) { body }
        }`,
        variables: { chatId },
      })
      .expect(200);

    expect(listRes.body.errors).toBeUndefined();
    const msgs = listRes.body.data.chatMessages as { body: string }[];
    expect(msgs.map((m) => m.body)).toEqual(bodies);
  });
});
