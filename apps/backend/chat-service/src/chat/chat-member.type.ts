import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class ChatMemberType {
  @Field(() => ID)
  chatId: string;

  @Field(() => ID)
  userId: string;

  @Field()
  joinedAt: Date;
}
