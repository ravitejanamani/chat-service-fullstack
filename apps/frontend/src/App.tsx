import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useSubscription } from '@apollo/client/react';
import { userClient, chatClient } from './apollo';
import { CREATE_USER, LIST_USERS } from './graphql/user';
import {
  CHAT_MESSAGES,
  CREATE_CHAT,
  JOIN_CHAT,
  LIST_CHATS,
  MESSAGE_SUB,
  SEND_MESSAGE,
} from './graphql/chat';

type MessageRow = {
  id: string;
  body: string;
  userId: string;
  createdAt: string;
};

export function App() {
  const [displayName, setDisplayName] = useState('');
  const [chatTitle, setChatTitle] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [chatId, setChatId] = useState('');
  const [body, setBody] = useState('');
  const [liveMessages, setLiveMessages] = useState<MessageRow[]>([]);

  const { data: usersData, refetch: refetchUsers } = useQuery(LIST_USERS, {
    client: userClient,
  });

  const {
    data: chatsData,
    refetch: refetchChats,
    error: chatsErr,
  } = useQuery(LIST_CHATS, { client: chatClient });

  const [createUser, { loading: creatingUser, error: createUserErr }] =
    useMutation(CREATE_USER, { client: userClient });

  const [createChat, { loading: creatingChat, error: createChatErr }] =
    useMutation(CREATE_CHAT, { client: chatClient });

  const [joinChat, { loading: joining, error: joinErr }] = useMutation(
    JOIN_CHAT,
    { client: chatClient },
  );

  const {
    data: historyData,
    refetch: refetchHistory,
    error: historyErr,
  } = useQuery(CHAT_MESSAGES, {
    client: chatClient,
    variables: { chatId },
    skip: !chatId,
  });

  const [sendMessage, { loading: sending, error: sendErr }] = useMutation(
    SEND_MESSAGE,
    { client: chatClient },
  );

  const { data: subData, error: subErr } = useSubscription(MESSAGE_SUB, {
    client: chatClient,
    variables: { chatId },
    skip: !chatId,
  });

  useEffect(() => {
    if (!historyData?.chatMessages) return;
    setLiveMessages(
      [...historyData.chatMessages].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
          a.id.localeCompare(b.id),
      ),
    );
  }, [historyData]);

  useEffect(() => {
    const m = subData?.messageAdded;
    if (!m) return;
    setLiveMessages((prev) => {
      if (prev.some((x) => x.id === m.id)) return prev;
      const next = [...prev, m];
      next.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime() ||
          a.id.localeCompare(b.id),
      );
      return next;
    });
  }, [subData]);

  const onCreateUser = useCallback(async () => {
    if (!displayName.trim()) return;
    const r = await createUser({
      variables: { input: { displayName: displayName.trim() } },
    });
    const id = r.data?.createUser?.id;
    if (id) setSelectedUserId(id);
    setDisplayName('');
    await refetchUsers();
  }, [createUser, displayName, refetchUsers]);

  const onCreateChat = useCallback(async () => {
    const r = await createChat({
      variables: { input: chatTitle.trim() ? { title: chatTitle.trim() } : {} },
    });
    const id = r.data?.createChat?.id;
    if (id) {
      setChatId(id);
      setChatTitle('');
      await refetchChats();
      await refetchHistory({ chatId: id });
    }
  }, [createChat, chatTitle, refetchChats, refetchHistory]);

  const onJoinChat = useCallback(async () => {
    if (!chatId || !selectedUserId) return;
    await joinChat({
      variables: { input: { chatId, userId: selectedUserId } },
    });
    await refetchHistory();
  }, [joinChat, chatId, selectedUserId, refetchHistory]);

  const onSend = useCallback(async () => {
    if (!chatId || !selectedUserId || !body.trim()) return;
    await sendMessage({
      variables: {
        input: { chatId, userId: selectedUserId, body: body.trim() },
      },
    });
    setBody('');
    await refetchHistory();
  }, [sendMessage, chatId, selectedUserId, body, refetchHistory]);

  const users = usersData?.users ?? [];
  const chats = chatsData?.chats ?? [];

  const chatOptionLabel = useCallback(
    (c: { id: string; title: string }) => {
      const sameTitle = chats.filter((x: { title: string }) => x.title === c.title)
        .length;
      return sameTitle > 1
        ? `${c.title} (${c.id.slice(0, 8)}…)`
        : c.title;
    },
    [chats],
  );

  const err = useMemo(
    () =>
      [
        createUserErr,
        createChatErr,
        chatsErr,
        joinErr,
        historyErr,
        sendErr,
        subErr,
      ].find(Boolean),
    [
      createUserErr,
      createChatErr,
      chatsErr,
      joinErr,
      historyErr,
      sendErr,
      subErr,
    ],
  );

  return (
    <div className="app">
      <h1>Real-time chat</h1>

      <div className="panel">
        <div className="row">
          <label>Users</label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
          >
            <option value="">Select user</option>
            {users.map((u: { id: string; displayName: string }) => (
              <option key={u.id} value={u.id}>
                {u.displayName}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <label>New user</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Display name"
          />
          <button
            type="button"
            disabled={creatingUser}
            onClick={() => void onCreateUser()}
          >
            Create user
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="row">
          <label>Chats</label>
          <select
            value={chatId}
            onChange={(e) => setChatId(e.target.value)}
          >
            <option value="">Select chat</option>
            {chats.map((c: { id: string; title: string }) => (
              <option key={c.id} value={c.id}>
                {chatOptionLabel(c)}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <label>New chat</label>
          <input
            value={chatTitle}
            onChange={(e) => setChatTitle(e.target.value)}
            placeholder="Title (optional)"
          />
          <button
            type="button"
            disabled={creatingChat}
            onClick={() => void onCreateChat()}
          >
            Create chat
          </button>
          <button
            type="button"
            disabled={joining || !chatId || !selectedUserId}
            onClick={() => void onJoinChat()}
          >
            Join chat
          </button>
        </div>
      </div>

      <div className="panel">
        <div className="row">
          <label>Message</label>
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type a message"
            onKeyDown={(e) => {
              if (e.key === 'Enter') void onSend();
            }}
          />
          <button
            type="button"
            disabled={sending || !chatId || !selectedUserId}
            onClick={() => void onSend()}
          >
            Send
          </button>
        </div>
        <div className="messages">
          {liveMessages.length === 0 ? (
            <div className="msg">No messages yet.</div>
          ) : (
            liveMessages.map((m) => (
              <div key={m.id} className="msg">
                <strong>{m.userId.slice(0, 8)}…</strong>: {m.body}
                <time>{new Date(m.createdAt).toLocaleTimeString()}</time>
              </div>
            ))
          )}
        </div>
      </div>

      {err ? <p className="error">{err.message}</p> : null}
    </div>
  );
}
