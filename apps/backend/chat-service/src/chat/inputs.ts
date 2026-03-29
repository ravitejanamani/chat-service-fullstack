import { Field, InputType, ID } from '@nestjs/graphql';
import { IsString, IsUUID, MinLength, MaxLength, IsOptional } from 'class-validator';

@InputType()
export class CreateChatInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}

@InputType()
export class JoinChatInput {
  @Field(() => ID)
  @IsUUID()
  chatId: string;

  @Field(() => ID)
  @IsUUID()
  userId: string;
}

@InputType()
export class SendMessageInput {
  @Field(() => ID)
  @IsUUID()
  chatId: string;

  @Field(() => ID)
  @IsUUID()
  userId: string;

  @Field()
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  body: string;
}
