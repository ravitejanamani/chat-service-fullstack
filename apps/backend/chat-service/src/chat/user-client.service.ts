import { Injectable, BadRequestException } from '@nestjs/common';

/** Validates user id exists via User Service GraphQL (cross-service call). */
@Injectable()
export class UserClientService {
  private readonly url =
    process.env.USER_SERVICE_URL ?? 'http://localhost:4001/graphql';

  async assertUserExists(userId: string): Promise<void> {
    const query = `query User($id: ID!) { user(id: $id) { id } }`;
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { id: userId } }),
    });
    if (!res.ok) {
      throw new BadRequestException('User service unavailable');
    }
    const body = (await res.json()) as {
      data?: { user?: { id: string } };
      errors?: { message: string }[];
    };
    if (body.errors?.length || !body.data?.user) {
      throw new BadRequestException('Invalid user id');
    }
  }
}
