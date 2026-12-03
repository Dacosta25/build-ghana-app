import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  publicChatSocket,
} from "../../utils/publicChatSocket";

import {
  installChatSoundUnlockListeners,
  playChatNotificationSound,
  unlockChatNotificationSound,
} from "../../utils/chatNotificationSound";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const STORAGE_KEYS = {
  visitorId:
    "gobuildPublicChatVisitorId",

  conversationId:
    "gobuildPublicChatConversationId",

  accessToken:
    "gobuildPublicChatAccessToken",
};

const ENQUIRY_CATEGORIES = [
  "General Enquiry",
  "Company Services",
  "Diaspora Construction",
  "Worker Registration",
  "Project Management",
  "Payments",
  "Technical Support",
  "Other",
];

const createIdentifier = (prefix) => {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `${prefix}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}`;
};

const formatMessageTime = (value) => {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      hour: "2-digit",
      minute: "2-digit",
    }
  ).format(date);
};

const readStoredSession = () => ({
  visitorId:
    localStorage.getItem(
      STORAGE_KEYS.visitorId
    ) || "",

  conversationId:
    localStorage.getItem(
      STORAGE_KEYS.conversationId
    ) || "",

  accessToken:
    localStorage.getItem(
      STORAGE_KEYS.accessToken
    ) || "",
});

const saveSession = ({
  visitorId,
  conversationId,
  accessToken,
}) => {
  localStorage.setItem(
    STORAGE_KEYS.visitorId,
    visitorId
  );

  localStorage.setItem(
    STORAGE_KEYS.conversationId,
    conversationId
  );

  localStorage.setItem(
    STORAGE_KEYS.accessToken,
    accessToken
  );
};

const clearSession = () => {
  Object.values(
    STORAGE_KEYS
  ).forEach((storageKey) => {
    localStorage.removeItem(storageKey);
  });
};

const appendUniqueMessage = (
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
    return [
      ...messages,
      incomingMessage,
    ];
  }

  const existingIndex =
    messages.findIndex((message) => {
      const currentId =
        message._id ||
        message.clientMessageId;

      return currentId === incomingId;
    });

  if (existingIndex === -1) {
    return [
      ...messages,
      incomingMessage,
    ];
  }

  return messages.map(
    (message, index) =>
      index === existingIndex
        ? {
            ...message,
            ...incomingMessage,
            pending: false,
            failed: false,
          }
        : message
  );
};

export default function PublicChatWidget() {
  const messagesEndRef = useRef(null);
  const typingTimerRef = useRef(null);
  const isOpenRef = useRef(false);

  const [isOpen, setIsOpen] =
    useState(false);

  const [
    showWelcomePrompt,
    setShowWelcomePrompt,
  ] = useState(true);

  const [view, setView] =
    useState("welcome");

  const [session, setSession] =
    useState(readStoredSession);

  const [conversation, setConversation] =
    useState(null);

  const [messages, setMessages] =
    useState([]);

  const [formData, setFormData] =
    useState({
      visitorName: "",
      visitorEmail: "",
      visitorPhone: "",
      enquiryCategory:
        "General Enquiry",
      message: "",
    });

  const [draftMessage, setDraftMessage] =
    useState("");

  const [connected, setConnected] =
    useState(
      publicChatSocket.connected
    );

  const [adminTyping, setAdminTyping] =
    useState(false);

  const [starting, setStarting] =
    useState(false);

  const [restoring, setRestoring] =
    useState(false);

  const [sending, setSending] =
    useState(false);

  const [error, setError] =
    useState("");

  const [statusNotice, setStatusNotice] =
    useState("");

  const [unreadCount, setUnreadCount] =
    useState(0);

  const conversationClosed =
    conversation?.status === "Closed";

  const conversationResolved =
    conversation?.status === "Resolved";

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  useEffect(() => {
  return installChatSoundUnlockListeners();
  }, []);

  const visitorHeaders = useCallback(
    () => ({
      "Content-Type":
        "application/json",

      "x-visitor-id":
        session.visitorId,

      "x-conversation-token":
        session.accessToken,
    }),
    [
      session.visitorId,
      session.accessToken,
    ]
  );

  const joinVisitorConversation =
    useCallback(
      (
        activeSession = session
      ) => {
        if (
          !activeSession.conversationId ||
          !activeSession.visitorId ||
          !activeSession.accessToken ||
          !publicChatSocket.connected
        ) {
          return;
        }

        publicChatSocket.emit(
          "visitor:join",
          {
            conversationId:
              activeSession.conversationId,

            visitorId:
              activeSession.visitorId,

            accessToken:
              activeSession.accessToken,
          },
          (response) => {
            if (!response?.success) {
              setError(
                response?.message ||
                  "Unable to join live support"
              );

              return;
            }

            setConnected(true);
          }
        );
      },
      [session]
    );

  const restoreConversation =
    useCallback(async () => {
      if (
        !session.conversationId ||
        !session.visitorId ||
        !session.accessToken
      ) {
        setView("welcome");
        return;
      }

      try {
        setRestoring(true);
        setError("");

        const [
          conversationResponse,
          messagesResponse,
        ] = await Promise.all([
          fetch(
            `${API_URL}/public-chat/conversations/${session.conversationId}`,
            {
              headers:
                visitorHeaders(),
            }
          ),

          fetch(
            `${API_URL}/public-chat/conversations/${session.conversationId}/messages`,
            {
              headers:
                visitorHeaders(),
            }
          ),
        ]);

        const conversationData =
          await conversationResponse.json();

        const messagesData =
          await messagesResponse.json();

        if (
          !conversationResponse.ok ||
          !messagesResponse.ok
        ) {
          throw new Error(
            conversationData.message ||
              messagesData.message ||
              "Unable to restore the conversation"
          );
        }

        setConversation(
          conversationData.conversation
        );

        setMessages(
          Array.isArray(
            messagesData.messages
          )
            ? messagesData.messages
            : []
        );

        setUnreadCount(0);
        setView("conversation");

        if (
          conversationData.conversation
            ?.status === "Closed"
        ) {
          setStatusNotice(
            "This conversation is closed. Start a new enquiry if you require further assistance."
          );
        } else if (
          conversationData.conversation
            ?.status === "Resolved"
        ) {
          setStatusNotice(
            "Support marked this enquiry as resolved. Sending another message will reopen it."
          );
        } else {
          setStatusNotice("");
        }

        if (
          !publicChatSocket.connected
        ) {
          publicChatSocket.connect();
        } else {
          joinVisitorConversation();
        }
      } catch (requestError) {
        console.error(
          "Restore public chat error:",
          requestError
        );

        clearSession();

        setSession({
          visitorId: "",
          conversationId: "",
          accessToken: "",
        });

        setConversation(null);
        setMessages([]);
        setView("welcome");

        setError(
          requestError.message ||
            "Your previous conversation could not be restored"
        );
      } finally {
        setRestoring(false);
      }
    }, [
      session,
      visitorHeaders,
      joinVisitorConversation,
    ]);

  useEffect(() => {
    const handleConnect = () => {
      setConnected(true);
      joinVisitorConversation();
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handleConnectError = (
      socketError
    ) => {
      console.error(
        "Public chat socket connection error:",
        socketError
      );

      setConnected(false);
    };

  const handleNewMessage = (payload) => {
  const incomingMessage =
    payload?.chatMessage;

  if (!incomingMessage) {
    return;
  }

  const incomingConversationId =
    incomingMessage.conversation?._id ||
    incomingMessage.conversation ||
    payload?.conversationId;

  if (
    incomingConversationId &&
    session.conversationId &&
    incomingConversationId !==
      session.conversationId
  ) {
    return;
  }

  setMessages((current) =>
    appendUniqueMessage(
      current,
      incomingMessage
    )
  );

  if (
    incomingMessage.senderType ===
    "admin"
  ) {
    playChatNotificationSound({
      variant: "message",
    });

    if (!isOpenRef.current) {
      setUnreadCount(
        (current) => current + 1
      );
    }
  }
};

    const handleStatusChanged = (
      payload
    ) => {
      if (
        !payload?.conversationId ||
        payload.conversationId !==
          session.conversationId
      ) {
        return;
      }

      setConversation((current) => ({
        ...current,

        status:
          payload.status,

        resolvedAt:
          payload.resolvedAt ||
          null,

        closedAt:
          payload.closedAt ||
          null,

        updatedAt:
          payload.updatedAt,
      }));

      if (
        payload.status === "Closed"
      ) {
        setDraftMessage("");
        setAdminTyping(false);

        setStatusNotice(
          "This conversation has been closed by support. Start a new enquiry if you require further assistance."
        );

        return;
      }

      if (
        payload.status === "Resolved"
      ) {
        setStatusNotice(
          "Support marked this enquiry as resolved. Sending another message will reopen it."
        );

        return;
      }

      if (payload.status === "Open") {
        setStatusNotice(
          "This conversation has been reopened."
        );

        window.setTimeout(() => {
          setStatusNotice("");
        }, 4000);

        return;
      }

      setStatusNotice("");
    };

    const handleTypingStarted = (
      payload
    ) => {
      if (
        payload?.senderType ===
          "admin" &&
        payload?.conversationId ===
          session.conversationId
      ) {
        setAdminTyping(true);
      }
    };

    const handleTypingStopped = (
      payload
    ) => {
      if (
        payload?.senderType ===
          "admin" &&
        payload?.conversationId ===
          session.conversationId
      ) {
        setAdminTyping(false);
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
      "message:new",
      handleNewMessage
    );

    publicChatSocket.on(
      "conversation:status-changed",
      handleStatusChanged
    );

    publicChatSocket.on(
      "typing:started",
      handleTypingStarted
    );

    publicChatSocket.on(
      "typing:stopped",
      handleTypingStopped
    );

    if (
      session.conversationId &&
      !publicChatSocket.connected
    ) {
      publicChatSocket.connect();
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
        "message:new",
        handleNewMessage
      );

      publicChatSocket.off(
        "conversation:status-changed",
        handleStatusChanged
      );

      publicChatSocket.off(
        "typing:started",
        handleTypingStarted
      );

      publicChatSocket.off(
        "typing:stopped",
        handleTypingStopped
      );
    };
  }, [
    session.conversationId,
    joinVisitorConversation,
  ]);

  useEffect(() => {
    if (
      session.conversationId &&
      session.visitorId &&
      session.accessToken
    ) {
      restoreConversation();
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behaviour: "smooth",
      block: "end",
    });
  }, [messages, adminTyping]);

  useEffect(() => {
    return () => {
      window.clearTimeout(
        typingTimerRef.current
      );
    };
  }, []);

 const openWidget = () => {
  unlockChatNotificationSound();

  setIsOpen(true);
  setShowWelcomePrompt(false);
  setUnreadCount(0);
  setError("");

  if (session.conversationId) {
    setView("conversation");
  }
};

  const toggleWidget = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }

    openWidget();
  };

  const updateFormField = (event) => {
    const {
      name,
      value,
    } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  };

  const startConversation = async (
    event
  ) => {
    event.preventDefault();

    if (starting) {
      return;
    }

    const cleanName =
      formData.visitorName.trim();

    const cleanEmail =
      formData.visitorEmail.trim();

    const cleanPhone =
      formData.visitorPhone.trim();

    const cleanMessage =
      formData.message.trim();

    if (!cleanName) {
      setError("Enter your name");
      return;
    }

    if (
      !cleanEmail &&
      !cleanPhone
    ) {
      setError(
        "Enter an email address or phone number"
      );

      return;
    }

    if (!cleanMessage) {
      setError("Enter your enquiry");
      return;
    }

    try {
      setStarting(true);
      setError("");

      const visitorId =
        session.visitorId ||
        createIdentifier("visitor");

      const response = await fetch(
        `${API_URL}/public-chat/conversations`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            visitorId,

            visitorName:
              cleanName,

            visitorEmail:
              cleanEmail,

            visitorPhone:
              cleanPhone,

            enquiryCategory:
              formData.enquiryCategory,

            message:
              cleanMessage,
          }),
        }
      );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to start the conversation"
        );
      }

      const newSession = {
        visitorId:
          data.visitorId,

        conversationId:
          data.conversationId,

        accessToken:
          data.accessToken,
      };

      saveSession(newSession);
      setSession(newSession);

      setConversation(
        data.conversation
      );

      setMessages(
        data.initialMessage
          ? [data.initialMessage]
          : []
      );

      setFormData({
        visitorName:
          cleanName,

        visitorEmail:
          cleanEmail,

        visitorPhone:
          cleanPhone,

        enquiryCategory:
          formData.enquiryCategory,

        message: "",
      });

      setView("conversation");
      setStatusNotice("");
      setUnreadCount(0);

      if (
        !publicChatSocket.connected
      ) {
        publicChatSocket.connect();
      } else {
        joinVisitorConversation(
          newSession
        );
      }
    } catch (requestError) {
      console.error(
        "Start public chat error:",
        requestError
      );

      setError(
        requestError.message ||
          "Unable to start the conversation"
      );
    } finally {
      setStarting(false);
    }
  };

  const sendMessage = (event) => {
    event.preventDefault();

    if (conversationClosed) {
      setError(
        "This conversation is closed. Start a new enquiry to continue."
      );

      return;
    }

    const messageText =
      draftMessage.trim();

    if (
      !messageText ||
      sending
    ) {
      return;
    }

    if (
      !session.conversationId ||
      !session.visitorId ||
      !session.accessToken
    ) {
      setError(
        "The conversation session is unavailable. Please start a new enquiry."
      );

      return;
    }

    if (
      !publicChatSocket.connected
    ) {
      setError(
        "Live support is reconnecting. Please try again."
      );

      publicChatSocket.connect();
      return;
    }

    const clientMessageId =
      createIdentifier("message");

    const optimisticMessage = {
      _id: clientMessageId,
      clientMessageId,
      senderType: "visitor",
      message: messageText,
      createdAt:
        new Date().toISOString(),
      pending: true,
      failed: false,
    };

    setMessages((current) => [
      ...current,
      optimisticMessage,
    ]);

    setDraftMessage("");
    setSending(true);
    setError("");

    publicChatSocket.emit(
      "typing:stop",
      {
        conversationId:
          session.conversationId,
      }
    );

    publicChatSocket.emit(
      "visitor:message",
      {
        conversationId:
          session.conversationId,

        visitorId:
          session.visitorId,

        accessToken:
          session.accessToken,

        clientMessageId,

        message:
          messageText,
      },
      (response) => {
        setSending(false);

        if (!response?.success) {
          setMessages((current) =>
            current.map((message) =>
              message.clientMessageId ===
              clientMessageId
                ? {
                    ...message,
                    pending: false,
                    failed: true,
                  }
                : message
            )
          );

          setError(
            response?.message ||
              "The message could not be sent"
          );

          return;
        }

        setMessages((current) =>
          current.map((message) =>
            message.clientMessageId ===
            clientMessageId
              ? {
                  ...message,
                  ...response.chatMessage,
                  pending: false,
                  failed: false,
                }
              : message
          )
        );

        if (conversationResolved) {
          setConversation((current) => ({
            ...current,
            status: "Open",
            resolvedAt: null,
          }));

          setStatusNotice(
            "This conversation has been reopened."
          );

          window.setTimeout(() => {
            setStatusNotice("");
          }, 4000);
        }
      }
    );
  };

  const handleDraftChange = (
    event
  ) => {
    const value =
      event.target.value;

    if (conversationClosed) {
      return;
    }

    setDraftMessage(value);

    if (
      !session.conversationId ||
      !publicChatSocket.connected
    ) {
      return;
    }

    publicChatSocket.emit(
      "typing:start",
      {
        conversationId:
          session.conversationId,
      }
    );

    window.clearTimeout(
      typingTimerRef.current
    );

    typingTimerRef.current =
      window.setTimeout(() => {
        publicChatSocket.emit(
          "typing:stop",
          {
            conversationId:
              session.conversationId,
          }
        );
      }, 1000);
  };

  const startNewConversation = () => {
    clearSession();

    setSession({
      visitorId: "",
      conversationId: "",
      accessToken: "",
    });

    setConversation(null);
    setMessages([]);
    setDraftMessage("");
    setAdminTyping(false);
    setUnreadCount(0);
    setError("");
    setStatusNotice("");
    setView("welcome");

    setFormData({
      visitorName: "",
      visitorEmail: "",
      visitorPhone: "",
      enquiryCategory:
        "General Enquiry",
      message: "",
    });

    publicChatSocket.disconnect();
  };

  return (
    <div className="fixed bottom-5 right-5 z-[100] sm:bottom-7 sm:right-7">
      {isOpen && (
        <section className="mb-4 flex h-[min(650px,calc(100vh-120px))] w-[calc(100vw-40px)] max-w-[390px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <header className="bg-gradient-to-r from-slate-950 to-blue-900 px-5 py-4 text-white">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-bold">
                  GoBuild Ghana Support
                </h2>

                <div className="mt-1 flex items-center gap-2 text-xs text-slate-300">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      connected
                        ? "bg-green-400"
                        : "bg-amber-400"
                    }`}
                  />

                  {connected
                    ? "Live support connected"
                    : "Connecting to support"}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                unlockChatNotificationSound();
                setIsOpen(false);
                }}
                aria-label="Minimise live chat"
                className="rounded-lg p-1.5 text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                <span
                  aria-hidden="true"
                  className="text-xl"
                >
                  −
                </span>
              </button>
            </div>
          </header>

          {restoring ? (
            <div className="flex flex-1 items-center justify-center p-8">
              <div className="text-center">
                <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

                <p className="mt-4 text-sm font-semibold text-slate-700">
                  Restoring your conversation
                </p>
              </div>
            </div>
          ) : view === "welcome" ? (
            <form
              onSubmit={
                startConversation
              }
              className="flex-1 overflow-y-auto p-5"
            >
              <h3 className="text-lg font-bold text-slate-900">
                How can we help?
              </h3>

              <p className="mt-1 text-sm leading-6 text-slate-500">
                Ask about our company,
                services, registration or
                how the construction process
                works.
              </p>

              {error && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="chat-visitor-name"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Your name
                  </label>

                  <input
                    id="chat-visitor-name"
                    name="visitorName"
                    type="text"
                    value={
                      formData.visitorName
                    }
                    onChange={
                      updateFormField
                    }
                    required
                    maxLength={100}
                    autoComplete="name"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="chat-visitor-email"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Email address
                  </label>

                  <input
                    id="chat-visitor-email"
                    name="visitorEmail"
                    type="email"
                    value={
                      formData.visitorEmail
                    }
                    onChange={
                      updateFormField
                    }
                    maxLength={150}
                    autoComplete="email"
                    placeholder="Email or phone is required"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="chat-visitor-phone"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Phone number
                  </label>

                  <input
                    id="chat-visitor-phone"
                    name="visitorPhone"
                    type="tel"
                    value={
                      formData.visitorPhone
                    }
                    onChange={
                      updateFormField
                    }
                    maxLength={30}
                    autoComplete="tel"
                    placeholder="Email or phone is required"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                <div>
                  <label
                    htmlFor="chat-category"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Enquiry category
                  </label>

                  <select
                    id="chat-category"
                    name="enquiryCategory"
                    value={
                      formData.enquiryCategory
                    }
                    onChange={
                      updateFormField
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  >
                    {ENQUIRY_CATEGORIES.map(
                      (category) => (
                        <option
                          key={category}
                          value={category}
                        >
                          {category}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="chat-initial-message"
                    className="mb-1.5 block text-sm font-semibold text-slate-700"
                  >
                    Your enquiry
                  </label>

                  <textarea
                    id="chat-initial-message"
                    name="message"
                    value={
                      formData.message
                    }
                    onChange={
                      updateFormField
                    }
                    required
                    maxLength={2000}
                    rows={4}
                    placeholder="Tell us how we can help..."
                    className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={starting}
                className="mt-5 w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {starting
                  ? "Starting chat..."
                  : "Start live chat"}
              </button>
            </form>
          ) : (
            <>
              <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-800">
                      {conversation?.enquiryCategory ||
                        "General Enquiry"}
                    </p>

                    <p className="text-xs text-slate-500">
                      {conversation?.status ||
                        "Open"}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={
                      startNewConversation
                    }
                    className="text-xs font-semibold text-blue-700 hover:text-blue-900"
                  >
                    New enquiry
                  </button>
                </div>
              </div>

              <div
                aria-live="polite"
                className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4"
              >
                {messages.length === 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
                    No messages have been
                    sent yet.
                  </div>
                )}

                {messages.map(
                  (message) => {
                    const isVisitor =
                      message.senderType ===
                      "visitor";

                    return (
                      <div
                        key={
                          message._id ||
                          message.clientMessageId
                        }
                        className={`flex ${
                          isVisitor
                            ? "justify-end"
                            : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            isVisitor
                              ? "rounded-br-md bg-blue-600 text-white"
                              : "rounded-bl-md border border-slate-200 bg-white text-slate-800"
                          } ${
                            message.failed
                              ? "opacity-60"
                              : ""
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words leading-5">
                            {message.message}
                          </p>

                          <div
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                              isVisitor
                                ? "text-blue-100"
                                : "text-slate-400"
                            }`}
                          >
                            <span>
                              {formatMessageTime(
                                message.createdAt
                              )}
                            </span>

                            {message.pending && (
                              <span>
                                Sending
                              </span>
                            )}

                            {message.failed && (
                              <span>
                                Not sent
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  }
                )}

                {adminTyping &&
                  !conversationClosed && (
                    <div className="flex justify-start">
                      <div className="rounded-2xl rounded-bl-md border border-slate-200 bg-white px-4 py-2 text-xs text-slate-500 shadow-sm">
                        Support is typing...
                      </div>
                    </div>
                  )}

                <div
                  ref={messagesEndRef}
                />
              </div>

              {error && (
                <div className="border-t border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
                  {error}
                </div>
              )}

              {statusNotice && (
                <div
                  className={`border-t px-4 py-3 text-xs ${
                    conversationClosed
                      ? "border-slate-200 bg-slate-100 text-slate-600"
                      : conversationResolved
                        ? "border-green-200 bg-green-50 text-green-700"
                        : "border-blue-200 bg-blue-50 text-blue-700"
                  }`}
                >
                  {statusNotice}
                </div>
              )}

              <form
                onSubmit={sendMessage}
                className="border-t border-slate-200 bg-white p-3"
              >
                <div className="flex items-end gap-2">
                  <textarea
                    value={draftMessage}
                    onChange={
                      handleDraftChange
                    }
                    rows={1}
                    maxLength={2000}
                    disabled={
                      conversationClosed
                    }
                    placeholder={
                      conversationClosed
                        ? "This conversation is closed"
                        : "Type your message..."
                    }
                    className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                  />

                  <button
                    type="submit"
                    disabled={
                      sending ||
                      !draftMessage.trim() ||
                      !connected ||
                      conversationClosed
                    }
                    className="h-11 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sending
                      ? "Sending..."
                      : "Send"}
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      )}

      {!isOpen &&
        showWelcomePrompt && (
          <div className="relative mb-3 ml-auto w-fit max-w-[270px] rounded-xl border border-slate-200 bg-white px-4 py-3 pr-9 text-sm shadow-xl">
            <button
              type="button"
              onClick={() =>
                setShowWelcomePrompt(
                  false
                )
              }
              aria-label="Dismiss chat welcome message"
              className="absolute right-2 top-1.5 rounded p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              ×
            </button>

            <p className="font-bold text-slate-900">
              How may we assist you?
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Chat with the GoBuild Ghana
              team about our services and
              how everything works.
            </p>

            <button
              type="button"
              onClick={openWidget}
              className="mt-2 text-xs font-bold text-blue-600 transition hover:text-blue-800"
            >
              Start a conversation
            </button>

            <span
              aria-hidden="true"
              className="absolute -bottom-2 right-6 h-4 w-4 rotate-45 border-b border-r border-slate-200 bg-white"
            />
          </div>
        )}

      <button
        type="button"
        onClick={toggleWidget}
        aria-label={
          isOpen
            ? "Close live chat"
            : "Open live chat"
        }
        className="relative ml-auto flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl transition hover:scale-105 hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
      >
        <span
          aria-hidden="true"
          className="text-2xl"
        >
          {isOpen ? "×" : "💬"}
        </span>

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-xs font-bold text-white">
            {unreadCount > 9
              ? "9+"
              : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}