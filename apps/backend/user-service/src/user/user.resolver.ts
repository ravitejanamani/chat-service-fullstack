import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UserService } from './user.service';
import { UserType } from './user.type';
import { CreateUserInput } from './create-user.input';

@Resolver(() => UserType)
export class UserResolver {
  constructor(private readonly userService: UserService) {}

  @Mutation(() => UserType)
  createUser(@Args('input') input: CreateUserInput): Promise<UserType> {
    return this.userService.create(input.displayName);
  }

  @Query(() => UserType)
  user(@Args('id', { type: () => ID }) id: string): Promise<UserType> {
    return this.userService.findById(id);
  }

  @Query(() => [UserType])
  users(): Promise<UserType[]> {
    return this.userService.findAll();
  }
}
