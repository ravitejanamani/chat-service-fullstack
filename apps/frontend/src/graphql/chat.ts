import { gql } from '@apollo/client';

export const LIST_CHATS = gql`
  query Chats {
    chats {
      id
      title
      createdAt
    }
  }
`;

export const CREATE_CHAT = gql`
  mutation CreateChat($input: CreateChatInput) {
    createChat(input: $input) {
      id
      title
      createdAt
    }
  }
`;

export const JOIN_CHAT = gql`
  mutation JoinChat($input: JoinChatInput!) {
    joinChat(input: $input) {
      chatId
      userId
    }
  }
`;

export const SEND_MESSAGE = gql`
  mutation SendMessage($input: SendMessageInput!) {
    sendMessage(input: $input) {
      id
      body
      userId
      createdAt
    }
  }
`;

export const CHAT_MESSAGES = gql`
  query ChatMessages($chatId: ID!) {
    chatMessages(chatId: $chatId) {
      id
      body
      userId
      createdAt
    }
  }
`;

export const MESSAGE_SUB = gql`
  subscription MessageAdded($chatId: ID!) {
    messageAdded(chatId: $chatId) {
      id
      body
      userId
      createdAt
    }
  }
`;
