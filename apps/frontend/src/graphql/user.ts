import { gql } from '@apollo/client';

export const CREATE_USER = gql`
  mutation CreateUser($input: CreateUserInput!) {
    createUser(input: $input) {
      id
      displayName
      createdAt
    }
  }
`;

export const LIST_USERS = gql`
  query Users {
    users {
      id
      displayName
    }
  }
`;
