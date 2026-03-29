import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class MessageType {
  @Field(() => ID)
  id: string;

  @Field(() => ID)
  chatId: string;

  @Field(() => ID)
  userId: string;

  @Field()
  body: string;

  @Field()
  createdAt: Date;
}
