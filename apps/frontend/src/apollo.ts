import {
  ApolloClient,
  InMemoryCache,
  HttpLink,
  split,
} from '@apollo/client';
import { getMainDefinition } from '@apollo/client/utilities';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { createClient } from 'graphql-ws';

const userUri =
  import.meta.env.VITE_USER_GRAPHQL_URL ?? 'http://localhost:4001/graphql';
const chatHttpUri =
  import.meta.env.VITE_CHAT_GRAPHQL_HTTP ?? 'http://localhost:4002/graphql';
const chatWsUri =
  import.meta.env.VITE_CHAT_GRAPHQL_WS ?? 'ws://localhost:4002/graphql';

export const userClient = new ApolloClient({
  link: new HttpLink({ uri: userUri, credentials: 'include' }),
  cache: new InMemoryCache(),
});

const wsLink = new GraphQLWsLink(
  createClient({
    url: chatWsUri,
  }),
);

const chatHttpLink = new HttpLink({
  uri: chatHttpUri,
  credentials: 'include',
});

const chatSplitLink = split(
  ({ query }) => {
    const def = getMainDefinition(query);
    return (
      def.kind === 'OperationDefinition' && def.operation === 'subscription'
    );
  },
  wsLink,
  chatHttpLink,
);

export const chatClient = new ApolloClient({
  link: chatSplitLink,
  cache: new InMemoryCache(),
});
