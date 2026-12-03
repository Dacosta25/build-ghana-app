import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  publicChatSocket,
} from "../../utils/publicChatSocket";

import {
  adminFetch,
} from "../../utils/adminApi";

import {
  installChatSoundUnlockListeners,
  isChatSoundMuted,
  playChatNotificationSound,
  setChatSoundMuted,
  unlockChatNotificationSound,
} from "../../utils/chatNotificationSound";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const STATUS_OPTIONS = [
  "All",
  "Open",
  "In Progress",
  "Resolved",
  "Closed",
];

const formatTime = (value) => {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatDateTime = (value) => {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getStatusStyles = (status) => {
  const styles = {
    Open:
      "border-blue-200 bg-blue-50 text-blue-700",

    "In Progress":
      "border-amber-200 bg-amber-50 text-amber-700",

    Resolved:
      "border-green-200 bg-green-50 text-green-700",

    Closed:
      "border-slate-300 bg-slate-100 text-slate-600",
  };

  return (
    styles[status] ||
    "border-slate-200 bg-slate-50 text-slate-700"
  );
};

const getConversationIdFromMessage = (
  message,
  payload
) =>
  message?.conversation?._id ||
  message?.conversation ||
  payload?.conversationId ||
  "";

const addUniqueMessage = (
  messages,
  incomingMessage
) => {
  if (!incomingMessage) {
    return messages;
  }

  const incomingId =
    incomingMessage._id ||
    incomingMessage.clientMessageId;

  if (!incomingId) {
    return [...messages, incomingMessage];
  }

  const existingIndex = messages.findIndex(
    (message) =>
      (
        message._id ||
        message.clientMessageId
      ) === incomingId
  );

  if (existingIndex === -1) {
    return [...messages, incomingMessage];
  }

  return messages.map((message, index) =>
    index === existingIndex
      ? {
          ...message,
          ...incomingMessage,
        }
      : message
  );
};

const sortConversations = (conversations) =>
  [...conversations].sort(
    (firstConversation, secondConversation) =>
      new Date(
        secondConversation.lastMessageAt ||
          secondConversation.updatedAt ||
          0
      ).getTime() -
      new Date(
        firstConversation.lastMessageAt ||
          firstConversation.updatedAt ||
          0
      ).getTime()
  );

export default function PublicChatInbox() {
  const messagesEndRef = useRef(null);

  const selectedConversationIdRef =
    useRef("");

  const typingTimerRef = useRef(null);

  const notifiedMessageIdsRef = useRef(
    new Set()
  );

  const knownConversationIdsRef = useRef(
    new Set()
  );

  const initialConversationsLoadedRef =
    useRef(false);

  const [conversations, setConversations] =
    useState([]);

  const [
    selectedConversation,
    setSelectedConversation,
  ] = useState(null);

  const [messages, setMessages] =
    useState([]);

  const [searchTerm, setSearchTerm] =
    useState("");

  const [statusFilter, setStatusFilter] =
    useState("All");

  const [reply, setReply] =
    useState("");

  const [loading, setLoading] =
    useState(true);

  const [
    loadingMessages,
    setLoadingMessages,
  ] = useState(false);

  const [refreshing, setRefreshing] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [connected, setConnected] =
    useState(publicChatSocket.connected);

  const [visitorTyping, setVisitorTyping] =
    useState(false);

  const [visitorOnline, setVisitorOnline] =
    useState(false);

  const [error, setError] =
    useState("");

  const [soundMuted, setSoundMuted] =
    useState(isChatSoundMuted);

  const getMessageIdentifier = useCallback(
    (message, conversationId = "") => {
      if (!message) {
        return "";
      }

      return (
        message._id ||
        message.clientMessageId ||
        [
          conversationId,
          message.senderType || "",
          message.createdAt || "",
          message.message || "",
        ].join(":")
      );
    },
    []
  );

  const notifyForVisitorMessage =
    useCallback(
      (
        incomingMessage,
        {
          conversationId = "",
          newConversation = false,
        } = {}
      ) => {
        if (
          !incomingMessage ||
          incomingMessage.senderType !==
            "visitor"
        ) {
          return;
        }

        const messageIdentifier =
          getMessageIdentifier(
            incomingMessage,
            conversationId
          );

        if (
          messageIdentifier &&
          notifiedMessageIdsRef.current.has(
            messageIdentifier
          )
        ) {
          return;
        }

        if (messageIdentifier) {
          notifiedMessageIdsRef.current.add(
            messageIdentifier
          );

          window.setTimeout(() => {
            notifiedMessageIdsRef.current.delete(
              messageIdentifier
            );
          }, 10000);
        }

        void playChatNotificationSound({
          variant: newConversation
            ? "new-conversation"
            : "message",
        });
      },
      [getMessageIdentifier]
    );

  const toggleSound = useCallback(() => {
    const nextMutedValue = !soundMuted;

    setSoundMuted(nextMutedValue);
    setChatSoundMuted(nextMutedValue);

    if (!nextMutedValue) {
      void unlockChatNotificationSound();

      void playChatNotificationSound({
        variant: "message",
      });
    }
  }, [soundMuted]);

  const loadConversations = useCallback(
    async ({
      showFullLoader = false,
    } = {}) => {
      try {
        if (showFullLoader) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setError("");

        const data = await adminFetch(
          `${API_URL}/public-chat/admin/conversations`
        );

        const loadedConversations =
          Array.isArray(data?.conversations)
            ? data.conversations
            : [];

        setConversations(
          sortConversations(
            loadedConversations
          )
        );

        knownConversationIdsRef.current =
          new Set(
            loadedConversations
              .map(
                (conversation) =>
                  conversation._id
              )
              .filter(Boolean)
          );

        initialConversationsLoadedRef.current =
          true;
      } catch (requestError) {
        console.error(
          "Load public chat conversations error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to load live-support conversations"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  const openConversation = useCallback(
    async (conversationId) => {
      if (!conversationId) {
        return;
      }

      try {
        setLoadingMessages(true);
        setError("");
        setVisitorTyping(false);
        setVisitorOnline(false);

        selectedConversationIdRef.current =
          conversationId;

        const data = await adminFetch(
          `${API_URL}/public-chat/admin/conversations/${conversationId}/messages`
        );

        const loadedConversation =
          data?.conversation || null;

        setSelectedConversation(
          loadedConversation
        );

        setMessages(
          Array.isArray(data?.messages)
            ? data.messages
            : []
        );

        setConversations((current) =>
          current.map((conversation) =>
            conversation._id === conversationId
              ? {
                  ...conversation,
                  ...loadedConversation,
                  adminUnreadCount: 0,
                }
              : conversation
          )
        );

        if (publicChatSocket.connected) {
          publicChatSocket.emit(
            "admin:join-conversation",
            {
              conversationId,
            },
            (response) => {
              if (!response?.success) {
                setError(
                  response?.message ||
                    "Unable to join the live conversation"
                );
              }
            }
          );
        }
      } catch (requestError) {
        console.error(
          "Open public chat conversation error:",
          requestError
        );

        selectedConversationIdRef.current =
          "";

        setError(
          requestError.message ||
            "Unable to open the conversation"
        );
      } finally {
        setLoadingMessages(false);
      }
    },
    []
  );

  useEffect(() => {
    return installChatSoundUnlockListeners();
  }, []);

  useEffect(() => {
    selectedConversationIdRef.current =
      selectedConversation?._id || "";
  }, [selectedConversation]);

  useEffect(() => {
    void loadConversations({
      showFullLoader: true,
    });
  }, [loadConversations]);

  useEffect(() => {
    const adminToken =
      localStorage.getItem("adminToken");

    const authenticateAdminSocket = () => {
      if (!adminToken) {
        setError(
          "Administrator authentication token is missing"
        );

        return;
      }

      publicChatSocket.emit(
        "admin:join",
        {
          token: adminToken,
        },
        (response) => {
          if (!response?.success) {
            setConnected(false);

            setError(
              response?.message ||
                "Unable to connect to live support"
            );

            return;
          }

          setConnected(true);

          const conversationId =
            selectedConversationIdRef.current;

          if (conversationId) {
            publicChatSocket.emit(
              "admin:join-conversation",
              {
                conversationId,
              }
            );
          }
        }
      );
    };

    const handleConnect = () => {
      setConnected(true);
      authenticateAdminSocket();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = (
      socketError
    ) => {
      console.error(
        "Admin live-support socket error:",
        socketError
      );

      setConnected(false);
    };

    const handleConversationUpdate = (
      payload
    ) => {
      const updatedConversation =
        payload?.conversation;

      const incomingMessage =
        payload?.chatMessage;

      if (!updatedConversation?._id) {
        return;
      }

      const conversationId =
        updatedConversation._id;

      const isNewConversation =
        initialConversationsLoadedRef.current &&
        !knownConversationIdsRef.current.has(
          conversationId
        );

      knownConversationIdsRef.current.add(
        conversationId
      );

      if (
        incomingMessage?.senderType ===
        "visitor"
      ) {
        notifyForVisitorMessage(
          incomingMessage,
          {
            conversationId,
            newConversation:
              isNewConversation,
          }
        );
      }

      setConversations((current) => {
        const exists = current.some(
          (conversation) =>
            conversation._id ===
            conversationId
        );

        const isSelected =
          selectedConversationIdRef.current ===
          conversationId;

        const currentConversation =
          current.find(
            (conversation) =>
              conversation._id ===
              conversationId
          );

        const currentUnreadCount = Number(
          currentConversation
            ?.adminUnreadCount || 0
        );

        const serverUnreadCount = Number(
          updatedConversation
            .adminUnreadCount || 0
        );

        const normalisedConversation = {
          ...currentConversation,
          ...updatedConversation,

          lastMessage:
            incomingMessage?.message ||
            updatedConversation.lastMessage ||
            currentConversation?.lastMessage,

          lastMessageAt:
            incomingMessage?.createdAt ||
            updatedConversation.lastMessageAt ||
            currentConversation?.lastMessageAt,

          adminUnreadCount: isSelected
            ? 0
            : Math.max(
                currentUnreadCount,
                serverUnreadCount,
                incomingMessage?.senderType ===
                  "visitor"
                  ? currentUnreadCount + 1
                  : 0
              ),
        };

        const updatedList = exists
          ? current.map((conversation) =>
              conversation._id ===
              conversationId
                ? normalisedConversation
                : conversation
            )
          : [
              {
                ...normalisedConversation,

                adminUnreadCount:
                  isSelected
                    ? 0
                    : Math.max(
                        serverUnreadCount,
                        incomingMessage
                          ?.senderType ===
                          "visitor"
                          ? 1
                          : 0
                      ),
              },
              ...current,
            ];

        return sortConversations(
          updatedList
        );
      });

      if (
        selectedConversationIdRef.current ===
        conversationId
      ) {
        setSelectedConversation(
          (current) => ({
            ...current,
            ...updatedConversation,
            adminUnreadCount: 0,
          })
        );

        if (incomingMessage) {
          setMessages((current) =>
            addUniqueMessage(
              current,
              incomingMessage
            )
          );
        }
      }
    };

    const handleNewMessage = (payload) => {
      const incomingMessage =
        payload?.chatMessage;

      if (!incomingMessage) {
        return;
      }

      const incomingConversationId =
        getConversationIdFromMessage(
          incomingMessage,
          payload
        );

      if (
        incomingMessage.senderType ===
        "visitor"
      ) {
        notifyForVisitorMessage(
          incomingMessage,
          {
            conversationId:
              incomingConversationId,
          }
        );
      }

      if (!incomingConversationId) {
        return;
      }

      const selectedConversationId =
        selectedConversationIdRef.current;

      const isSelected =
        incomingConversationId ===
        selectedConversationId;

      if (isSelected) {
        setMessages((current) =>
          addUniqueMessage(
            current,
            incomingMessage
          )
        );
      }

      setConversations((current) => {
        const exists = current.some(
          (conversation) =>
            conversation._id ===
            incomingConversationId
        );

        if (!exists) {
          void loadConversations();
          return current;
        }

        const updatedList = current.map(
          (conversation) => {
            if (
              conversation._id !==
              incomingConversationId
            ) {
              return conversation;
            }

            return {
              ...conversation,

              lastMessage:
                incomingMessage.message ||
                conversation.lastMessage,

              lastMessageAt:
                incomingMessage.createdAt ||
                conversation.lastMessageAt,

              adminUnreadCount:
                isSelected ||
                incomingMessage.senderType !==
                  "visitor"
                  ? isSelected
                    ? 0
                    : Number(
                        conversation.adminUnreadCount ||
                          0
                      )
                  : Number(
                      conversation.adminUnreadCount ||
                        0
                    ) + 1,
            };
          }
        );

        return sortConversations(
          updatedList
        );
      });
    };

    const handleTypingStarted = (
      payload
    ) => {
      if (
        payload?.senderType ===
          "visitor" &&
        payload?.conversationId ===
          selectedConversationIdRef.current
      ) {
        setVisitorTyping(true);
      }
    };

    const handleTypingStopped = (
      payload
    ) => {
      if (
        payload?.senderType ===
          "visitor" &&
        payload?.conversationId ===
          selectedConversationIdRef.current
      ) {
        setVisitorTyping(false);
      }
    };

    const handleVisitorPresence = (
      payload
    ) => {
      if (
        payload?.conversationId ===
        selectedConversationIdRef.current
      ) {
        setVisitorOnline(
          Boolean(payload.online)
        );
      }
    };

    publicChatSocket.on(
      "connect",
      handleConnect
    );

    publicChatSocket.on(
      "disconnect",
      handleDisconnect
    );

    publicChatSocket.on(
      "connect_error",
      handleConnectError
    );

    publicChatSocket.on(
      "conversation:updated",
      handleConversationUpdate
    );

    publicChatSocket.on(
      "message:new",
      handleNewMessage
    );

    publicChatSocket.on(
      "typing:started",
      handleTypingStarted
    );

    publicChatSocket.on(
      "typing:stopped",
      handleTypingStopped
    );

    publicChatSocket.on(
      "visitor:presence",
      handleVisitorPresence
    );

    if (!publicChatSocket.connected) {
      publicChatSocket.connect();
    } else {
      authenticateAdminSocket();
    }

    return () => {
      publicChatSocket.off(
        "connect",
        handleConnect
      );

      publicChatSocket.off(
        "disconnect",
        handleDisconnect
      );

      publicChatSocket.off(
        "connect_error",
        handleConnectError
      );

      publicChatSocket.off(
        "conversation:updated",
        handleConversationUpdate
      );

      publicChatSocket.off(
        "message:new",
        handleNewMessage
      );

      publicChatSocket.off(
        "typing:started",
        handleTypingStarted
      );

      publicChatSocket.off(
        "typing:stopped",
        handleTypingStopped
      );

      publicChatSocket.off(
        "visitor:presence",
        handleVisitorPresence
      );
    };
  }, [
    loadConversations,
    notifyForVisitorMessage,
  ]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [messages, visitorTyping]);

  useEffect(() => {
    return () => {
      window.clearTimeout(
        typingTimerRef.current
      );
    };
  }, []);

  const filteredConversations =
    useMemo(() => {
      const cleanSearch =
        searchTerm.trim().toLowerCase();

      return conversations.filter(
        (conversation) => {
          const matchesStatus =
            statusFilter === "All" ||
            conversation.status ===
              statusFilter;

          const searchableValues = [
            conversation.visitorName,
            conversation.visitorEmail,
            conversation.visitorPhone,
            conversation.enquiryCategory,
            conversation.lastMessage,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();

          const matchesSearch =
            !cleanSearch ||
            searchableValues.includes(
              cleanSearch
            );

          return (
            matchesStatus &&
            matchesSearch
          );
        }
      );
    }, [
      conversations,
      searchTerm,
      statusFilter,
    ]);

  const totalUnread = useMemo(
    () =>
      conversations.reduce(
        (total, conversation) =>
          total +
          Number(
            conversation.adminUnreadCount ||
              0
          ),
        0
      ),
    [conversations]
  );

  const sendReply = (event) => {
    event.preventDefault();

    const messageText = reply.trim();

    if (
      !messageText ||
      sending ||
      !selectedConversation?._id
    ) {
      return;
    }

    if (
      selectedConversation.status ===
      "Closed"
    ) {
      setError(
        "Reopen the conversation before replying"
      );

      return;
    }

    if (!publicChatSocket.connected) {
      setError(
        "Live support is reconnecting"
      );

      publicChatSocket.connect();
      return;
    }

    window.clearTimeout(
      typingTimerRef.current
    );

    setSending(true);
    setError("");

    publicChatSocket.emit(
      "typing:stop",
      {
        conversationId:
          selectedConversation._id,
      }
    );

    publicChatSocket.emit(
      "admin:message",
      {
        conversationId:
          selectedConversation._id,

        message: messageText,
      },
      (response) => {
        setSending(false);

        if (!response?.success) {
          setError(
            response?.message ||
              "Unable to send the reply"
          );

          return;
        }

        const sentMessage =
          response.chatMessage;

        setReply("");
        setVisitorTyping(false);

        setMessages((current) =>
          addUniqueMessage(
            current,
            sentMessage
          )
        );

        setSelectedConversation(
          (current) => ({
            ...current,
            status: "In Progress",

            lastMessage:
              sentMessage?.message ||
              messageText,

            lastMessageAt:
              sentMessage?.createdAt ||
              new Date().toISOString(),
          })
        );

        setConversations((current) =>
          sortConversations(
            current.map((conversation) =>
              conversation._id ===
              selectedConversation._id
                ? {
                    ...conversation,
                    status:
                      "In Progress",

                    lastMessage:
                      sentMessage?.message ||
                      messageText,

                    lastMessageAt:
                      sentMessage?.createdAt ||
                      new Date().toISOString(),

                    adminUnreadCount: 0,
                  }
                : conversation
            )
          )
        );
      }
    );
  };

  const handleReplyChange = (event) => {
    const value = event.target.value;

    setReply(value);

    if (
      !selectedConversation?._id ||
      !publicChatSocket.connected
    ) {
      return;
    }

    window.clearTimeout(
      typingTimerRef.current
    );

    if (!value.trim()) {
      publicChatSocket.emit(
        "typing:stop",
        {
          conversationId:
            selectedConversation._id,
        }
      );

      return;
    }

    publicChatSocket.emit(
      "typing:start",
      {
        conversationId:
          selectedConversation._id,
      }
    );

    typingTimerRef.current =
      window.setTimeout(() => {
        publicChatSocket.emit(
          "typing:stop",
          {
            conversationId:
              selectedConversation._id,
          }
        );
      }, 1000);
  };

  const handleReplyKeyDown = (event) => {
    const isEnterKey =
      event.key === "Enter";

    const isNewLine =
      event.shiftKey;

    const isComposing =
      event.nativeEvent?.isComposing ||
      event.isComposing;

    if (
      !isEnterKey ||
      isNewLine ||
      isComposing
    ) {
      return;
    }

    event.preventDefault();

    if (
      !reply.trim() ||
      sending ||
      !connected ||
      !selectedConversation?._id ||
      selectedConversation.status ===
        "Closed"
    ) {
      return;
    }

    window.clearTimeout(
      typingTimerRef.current
    );

    publicChatSocket.emit(
      "typing:stop",
      {
        conversationId:
          selectedConversation._id,
      }
    );

    event.currentTarget.form?.requestSubmit();
  };

  const updateConversationStatus =
    async (status) => {
      if (!selectedConversation?._id) {
        return;
      }

      try {
        setError("");

        const data = await adminFetch(
          `${API_URL}/public-chat/admin/conversations/${selectedConversation._id}/status`,
          {
            method: "PATCH",

            body: JSON.stringify({
              status,
            }),
          }
        );

        const updatedConversation =
          data?.conversation;

        if (!updatedConversation?._id) {
          throw new Error(
            "The server returned an invalid conversation"
          );
        }

        setSelectedConversation(
          updatedConversation
        );

        setConversations((current) =>
          current.map((conversation) =>
            conversation._id ===
            updatedConversation._id
              ? {
                  ...conversation,
                  ...updatedConversation,
                }
              : conversation
          )
        );

        if (status === "Closed") {
          window.clearTimeout(
            typingTimerRef.current
          );

          setReply("");
          setVisitorTyping(false);

          publicChatSocket.emit(
            "typing:stop",
            {
              conversationId:
                updatedConversation._id,
            }
          );
        }
      } catch (requestError) {
        console.error(
          "Update conversation status error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to update the conversation"
        );
      }
    };

  if (loading) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex min-h-64 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

            <p className="mt-4 font-semibold text-slate-800">
              Loading live support
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header className="border-b border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h3 className="text-xl font-bold text-slate-900">
                Live Support Inbox
              </h3>

              {totalUnread > 0 && (
                <span className="rounded-full bg-red-600 px-2.5 py-1 text-xs font-bold text-white">
                  {totalUnread} unread
                </span>
              )}
            </div>

            <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  connected
                    ? "bg-green-500"
                    : "bg-amber-500"
                }`}
              />

              {connected
                ? "Administrator connected to live support"
                : "Connecting to live support"}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={!soundMuted}
              className={`w-fit rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                soundMuted
                  ? "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  : "border-green-200 bg-green-50 text-green-700 hover:bg-green-100"
              }`}
            >
              {soundMuted
                ? "🔇 Sound off"
                : "🔔 Sound on"}
            </button>

            <button
              type="button"
              onClick={() => {
                void unlockChatNotificationSound();
                void loadConversations();
              }}
              disabled={refreshing}
              className="w-fit rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing
                ? "Refreshing..."
                : "Refresh Inbox"}
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}
      </header>

      <div className="grid min-h-[650px] lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 lg:border-b-0 lg:border-r">
          <div className="space-y-3 border-b border-slate-200 bg-slate-50 p-4">
            <input
              type="search"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(
                  event.target.value
                )
              }
              placeholder="Search name, email or enquiry"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value
                )
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {STATUS_OPTIONS.map(
                (status) => (
                  <option
                    key={status}
                    value={status}
                  >
                    {status === "All"
                      ? "All statuses"
                      : status}
                  </option>
                )
              )}
            </select>
          </div>

          <div className="max-h-[570px] overflow-y-auto">
            {filteredConversations.length ===
              0 && (
              <div className="p-8 text-center">
                <p className="font-semibold text-slate-800">
                  No conversations found
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  New public enquiries will
                  appear here.
                </p>
              </div>
            )}

            {filteredConversations.map(
              (conversation) => {
                const isSelected =
                  selectedConversation?._id ===
                  conversation._id;

                const unreadCount =
                  Number(
                    conversation.adminUnreadCount ||
                      0
                  );

                return (
                  <button
                    key={conversation._id}
                    type="button"
                    onClick={() =>
                      openConversation(
                        conversation._id
                      )
                    }
                    className={`w-full border-b border-slate-200 p-4 text-left transition ${
                      isSelected
                        ? "bg-blue-50"
                        : "bg-white hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-900">
                          {conversation.visitorName ||
                            "Website visitor"}
                        </p>

                        <p className="mt-1 truncate text-xs font-semibold text-blue-700">
                          {conversation.enquiryCategory ||
                            "General Enquiry"}
                        </p>
                      </div>

                      {unreadCount > 0 && (
                        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
                          {unreadCount > 99
                            ? "99+"
                            : unreadCount}
                        </span>
                      )}
                    </div>

                    <p className="mt-3 line-clamp-2 text-sm text-slate-600">
                      {conversation.lastMessage ||
                        "No message"}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${getStatusStyles(
                          conversation.status
                        )}`}
                      >
                        {conversation.status ||
                          "Open"}
                      </span>

                      <span className="text-[11px] text-slate-400">
                        {formatDateTime(
                          conversation.lastMessageAt
                        )}
                      </span>
                    </div>
                  </button>
                );
              }
            )}
          </div>
        </aside>

        <div className="flex min-h-[650px] flex-col">
          {!selectedConversation ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="max-w-sm text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blue-100 text-2xl">
                  💬
                </div>

                <h4 className="mt-4 text-lg font-bold text-slate-900">
                  Select a conversation
                </h4>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Choose a visitor enquiry from
                  the inbox to view messages and
                  reply.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="border-b border-slate-200 p-4 sm:p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-lg font-bold text-slate-900">
                        {selectedConversation.visitorName ||
                          "Website visitor"}
                      </h4>

                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-bold ${getStatusStyles(
                          selectedConversation.status
                        )}`}
                      >
                        {selectedConversation.status ||
                          "Open"}
                      </span>

                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          visitorOnline
                            ? "bg-green-100 text-green-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {visitorOnline
                          ? "Visitor online"
                          : "Visitor offline"}
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>
                        {selectedConversation.visitorEmail ||
                          "No email"}
                      </span>

                      <span>
                        {selectedConversation.visitorPhone ||
                          "No phone"}
                      </span>

                      <span>
                        {selectedConversation.enquiryCategory ||
                          "General Enquiry"}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        updateConversationStatus(
                          "In Progress"
                        )
                      }
                      className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 transition hover:bg-amber-100"
                    >
                      In progress
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateConversationStatus(
                          "Resolved"
                        )
                      }
                      className="rounded-lg border border-green-300 bg-green-50 px-3 py-2 text-xs font-bold text-green-700 transition hover:bg-green-100"
                    >
                      Resolve
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        updateConversationStatus(
                          "Closed"
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
                    >
                      Close
                    </button>

                    {[
                      "Resolved",
                      "Closed",
                    ].includes(
                      selectedConversation.status
                    ) && (
                      <button
                        type="button"
                        onClick={() =>
                          updateConversationStatus(
                            "Open"
                          )
                        }
                        className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-blue-700"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4 sm:p-5">
                {loadingMessages ? (
                  <div className="flex min-h-48 items-center justify-center">
                    <div className="h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
                    No messages were found in
                    this conversation.
                  </div>
                ) : (
                  messages.map((message) => {
                    const isAdmin =
                      message.senderType ===
                      "admin";

                    return (
                      <div
                        key={
                          message._id ||
                          message.clientMessageId ||
                          `${message.createdAt}-${message.message}`
                        }
                        className={`flex ${
                          isAdmin
                            ? "justify-end"
                            : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            isAdmin
                              ? "rounded-br-md bg-blue-600 text-white"
                              : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words leading-5">
                            {message.message}
                          </p>

                          <div
                            className={`mt-1 flex justify-end text-[10px] ${
                              isAdmin
                                ? "text-blue-100"
                                : "text-slate-400"
                            }`}
                          >
                            {formatTime(
                              message.createdAt
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}

                {visitorTyping && (
                  <div className="flex justify-start">
                    <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-2 text-xs text-slate-500 shadow-sm">
                      Visitor is typing...
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              <form
                onSubmit={sendReply}
                className="border-t border-slate-200 bg-white p-4"
              >
                <div className="flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <textarea
                      value={reply}
                      onChange={
                        handleReplyChange
                      }
                      onKeyDown={
                        handleReplyKeyDown
                      }
                      rows={2}
                      maxLength={2000}
                      disabled={
                        selectedConversation.status ===
                        "Closed"
                      }
                      placeholder={
                        selectedConversation.status ===
                        "Closed"
                          ? "Reopen the conversation before replying"
                          : "Type your reply..."
                      }
                      aria-label="Reply to website visitor"
                      className="max-h-32 min-h-12 w-full resize-none rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                    />

                    {selectedConversation.status !==
                      "Closed" && (
                      <p className="mt-1.5 text-xs text-slate-400">
                        Press Enter to send.
                        Use Shift + Enter for a
                        new line.
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={
                      sending ||
                      !reply.trim() ||
                      !connected ||
                      selectedConversation.status ===
                        "Closed"
                    }
                    className="h-12 shrink-0 rounded-xl bg-blue-600 px-5 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sending
                      ? "Sending..."
                      : "Send"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}