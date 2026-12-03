const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const PublicConversation = require(
  "../models/PublicConversation"
);

const PublicChatMessage = require(
  "../models/PublicChatMessage"
);

const ADMIN_ROOM =
  "public-chat-admins";

const cleanText = (
  value,
  maximumLength
) => {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maximumLength);
};

const conversationRoom = (
  conversationId
) =>
  `public-conversation:${conversationId}`;

const safelyAcknowledge = (
  acknowledgement,
  response
) => {
  if (
    typeof acknowledgement ===
    "function"
  ) {
    acknowledgement(response);
  }
};

const serialiseConversation = (
  conversation
) => ({
  _id:
    conversation._id,

  visitorName:
    conversation.visitorName,

  visitorEmail:
    conversation.visitorEmail,

  visitorPhone:
    conversation.visitorPhone,

  enquiryCategory:
    conversation.enquiryCategory,

  status:
    conversation.status,

  assignedAdmin:
    conversation.assignedAdmin ||
    null,

  lastMessage:
    conversation.lastMessage,

  lastMessageAt:
    conversation.lastMessageAt,

  lastSenderType:
    conversation.lastSenderType,

  adminUnreadCount:
    conversation.adminUnreadCount,

  visitorUnreadCount:
    conversation.visitorUnreadCount,

  visitorLastSeenAt:
    conversation.visitorLastSeenAt,

  adminLastSeenAt:
    conversation.adminLastSeenAt,

  resolvedAt:
    conversation.resolvedAt,

  closedAt:
    conversation.closedAt,

  createdAt:
    conversation.createdAt,

  updatedAt:
    conversation.updatedAt,
});

const emitConversationUpdate = (
  io,
  conversation,
  chatMessage = null
) => {
  io.to(ADMIN_ROOM).emit(
    "conversation:updated",
    {
      conversation:
        serialiseConversation(
          conversation
        ),

      chatMessage,
    }
  );
};

const emitStatusChange = ({
  io,
  conversation,
  previousStatus,
  updatedBy = null,
}) => {
  if (
    !previousStatus ||
    previousStatus ===
      conversation.status
  ) {
    return;
  }

  io.to(
    conversationRoom(
      conversation._id
    )
  ).emit(
    "conversation:status-changed",
    {
      conversationId:
        conversation._id.toString(),

      previousStatus,

      status:
        conversation.status,

      resolvedAt:
        conversation.resolvedAt,

      closedAt:
        conversation.closedAt,

      updatedAt:
        conversation.updatedAt,

      updatedBy,
    }
  );
};

const getAdminFromToken = (
  token
) => {
  if (!token) {
    return null;
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    const adminId =
      decoded.id ||
      decoded.userId ||
      decoded._id;

    const role =
      decoded.role ||
      decoded.userRole;

    if (
      !adminId ||
      role !== "admin"
    ) {
      return null;
    }

    return {
      id:
        adminId.toString(),

      role,

      email:
        decoded.email || "",

      fullName:
        decoded.fullName ||
        decoded.name ||
        "Administrator",
    };
  } catch (error) {
    console.error(
      "Admin socket token verification error:",
      error.message
    );

    return null;
  }
};

const authoriseVisitorConversation =
  async ({
    conversationId,
    visitorId,
    accessToken,
  }) => {
    if (
      !mongoose.isValidObjectId(
        conversationId
      )
    ) {
      return {
        error:
          "Invalid conversation ID",
      };
    }

    const cleanVisitorId =
      cleanText(
        visitorId,
        150
      );

    const cleanAccessToken =
      cleanText(
        accessToken,
        200
      );

    if (
      !cleanVisitorId ||
      !cleanAccessToken
    ) {
      return {
        error:
          "Visitor credentials are required",
      };
    }

    const conversation =
      await PublicConversation.findOne({
        _id:
          conversationId,

        visitorId:
          cleanVisitorId,
      }).select(
        "+accessTokenHash"
      );

    if (
      !conversation ||
      !conversation.matchesAccessToken(
        cleanAccessToken
      )
    ) {
      return {
        error:
          "Conversation access was denied",
      };
    }

    return {
      conversation,
    };
  };

const registerPublicChatSocket = (
  io
) => {
  io.on(
    "connection",
    (socket) => {
      console.log(
        `Chat socket connected: ${socket.id}`
      );

      socket.emit(
        "chat:connected",
        {
          message:
            "Connected to GoBuild Ghana live support",

          socketId:
            socket.id,
        }
      );

      /*
       * ADMIN: Authenticate and join the shared
       * administration inbox room.
       */
      socket.on(
        "admin:join",
        async (
          payload = {},
          acknowledgement
        ) => {
          try {
            const token =
              cleanText(
                payload.token,
                5000
              );

            const admin =
              getAdminFromToken(
                token
              );

            if (!admin) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Administrator authentication failed",
                }
              );
            }

            socket.data.userType =
              "admin";

            socket.data.admin =
              admin;

            await socket.join(
              ADMIN_ROOM
            );

            console.log(
              `Admin socket joined: ${socket.id}`
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  true,

                message:
                  "Administrator joined live support",
              }
            );
          } catch (error) {
            console.error(
              "Admin socket join error:",
              error
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  false,

                message:
                  "Unable to join live support",
              }
            );
          }
        }
      );

      /*
       * VISITOR: Join a private conversation room.
       */
      socket.on(
        "visitor:join",
        async (
          payload = {},
          acknowledgement
        ) => {
          try {
            const result =
              await authoriseVisitorConversation(
                {
                  conversationId:
                    payload.conversationId,

                  visitorId:
                    payload.visitorId,

                  accessToken:
                    payload.accessToken,
                }
              );

            if (result.error) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    result.error,
                }
              );
            }

            const conversation =
              result.conversation;

            const room =
              conversationRoom(
                conversation._id
              );

            /*
             * If this socket was previously attached to
             * another visitor conversation, leave it first.
             */
            if (
              socket.data
                .conversationId &&
              socket.data
                .conversationId !==
                conversation._id.toString()
            ) {
              await socket.leave(
                conversationRoom(
                  socket.data
                    .conversationId
                )
              );
            }

            socket.data.userType =
              "visitor";

            socket.data.visitorId =
              conversation.visitorId;

            socket.data.conversationId =
              conversation._id.toString();

            await socket.join(room);

            const now =
              new Date();

            conversation.visitorLastSeenAt =
              now;

            conversation.visitorUnreadCount =
              0;

            await conversation.save();

            await PublicChatMessage.updateMany(
              {
                conversation:
                  conversation._id,

                senderType:
                  "admin",

                readByVisitor:
                  false,
              },
              {
                $set: {
                  readByVisitor:
                    true,

                  readByVisitorAt:
                    now,

                  deliveryStatus:
                    "Read",
                },
              }
            );

            socket
              .to(room)
              .emit(
                "visitor:presence",
                {
                  conversationId:
                    conversation._id.toString(),

                  online:
                    true,
                }
              );

            io.to(
              ADMIN_ROOM
            ).emit(
              "conversation:updated",
              {
                conversation:
                  serialiseConversation(
                    conversation
                  ),
              }
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  true,

                conversationId:
                  conversation._id,

                status:
                  conversation.status,
              }
            );
          } catch (error) {
            console.error(
              "Visitor socket join error:",
              error
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  false,

                message:
                  "Unable to join the conversation",
              }
            );
          }
        }
      );

      /*
       * ADMIN: Join one selected conversation.
       */
      socket.on(
        "admin:join-conversation",
        async (
          payload = {},
          acknowledgement
        ) => {
          try {
            if (
              socket.data
                .userType !==
              "admin"
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Administrator authentication is required",
                }
              );
            }

            const conversationId =
              cleanText(
                payload.conversationId,
                100
              );

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Invalid conversation ID",
                }
              );
            }

            const conversation =
              await PublicConversation.findById(
                conversationId
              );

            if (!conversation) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Conversation not found",
                }
              );
            }

            const room =
              conversationRoom(
                conversationId
              );

            await socket.join(room);

            const now =
              new Date();

            const previousStatus =
              conversation.status;

            conversation.adminUnreadCount =
              0;

            conversation.adminLastSeenAt =
              now;

            conversation.assignedAdmin =
              conversation.assignedAdmin ||
              socket.data.admin.id;

            if (
              conversation.status ===
              "Open"
            ) {
              conversation.status =
                "In Progress";

              conversation.resolvedAt =
                null;

              conversation.closedAt =
                null;
            }

            await conversation.save();

            await PublicChatMessage.updateMany(
              {
                conversation:
                  conversationId,

                senderType:
                  "visitor",

                readByAdmin:
                  false,
              },
              {
                $set: {
                  readByAdmin:
                    true,

                  readByAdminAt:
                    now,

                  deliveryStatus:
                    "Read",
                },
              }
            );

            io.to(room).emit(
              "message:read",
              {
                conversationId,

                readerType:
                  "admin",

                readAt:
                  now,
              }
            );

            emitStatusChange({
              io,
              conversation,
              previousStatus,

              updatedBy: {
                _id:
                  socket.data
                    .admin.id,

                fullName:
                  socket.data
                    .admin
                    .fullName,

                email:
                  socket.data
                    .admin
                    .email,
              },
            });

            emitConversationUpdate(
              io,
              conversation
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  true,

                conversationId,

                status:
                  conversation.status,
              }
            );
          } catch (error) {
            console.error(
              "Admin join conversation error:",
              error
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  false,

                message:
                  "Unable to open the conversation",
              }
            );
          }
        }
      );

      /*
       * VISITOR: Send a live message.
       */
      socket.on(
        "visitor:message",
        async (
          payload = {},
          acknowledgement
        ) => {
          try {
            const result =
              await authoriseVisitorConversation(
                {
                  conversationId:
                    payload.conversationId,

                  visitorId:
                    payload.visitorId,

                  accessToken:
                    payload.accessToken,
                }
              );

            if (result.error) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    result.error,
                }
              );
            }

            const conversation =
              result.conversation;

            if (
              conversation.status ===
              "Closed"
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  status:
                    conversation.status,

                  message:
                    "This conversation is closed",
                }
              );
            }

            const messageText =
              cleanText(
                payload.message,
                2000
              );

            const clientMessageId =
              cleanText(
                payload.clientMessageId,
                150
              );

            if (!messageText) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "A message is required",
                }
              );
            }

            if (clientMessageId) {
              const existingMessage =
                await PublicChatMessage.findOne(
                  {
                    conversation:
                      conversation._id,

                    clientMessageId,
                  }
                );

              if (
                existingMessage
              ) {
                return safelyAcknowledge(
                  acknowledgement,
                  {
                    success:
                      true,

                    duplicate:
                      true,

                    chatMessage:
                      existingMessage,

                    conversation:
                      serialiseConversation(
                        conversation
                      ),
                  }
                );
              }
            }

            const previousStatus =
              conversation.status;

            const wasResolved =
              previousStatus ===
              "Resolved";

            const now =
              new Date();

            const chatMessage =
              await PublicChatMessage.create(
                {
                  conversation:
                    conversation._id,

                  senderType:
                    "visitor",

                  message:
                    messageText,

                  clientMessageId,

                  readByVisitor:
                    true,

                  readByVisitorAt:
                    now,
                }
              );

            conversation.lastMessage =
              messageText;

            conversation.lastMessageAt =
              now;

            conversation.lastSenderType =
              "visitor";

            conversation.adminUnreadCount =
              Number(
                conversation.adminUnreadCount ||
                  0
              ) + 1;

            conversation.visitorLastSeenAt =
              now;

            if (wasResolved) {
              conversation.status =
                "Open";

              conversation.resolvedAt =
                null;

              conversation.closedAt =
                null;
            }

            await conversation.save();

            const room =
              conversationRoom(
                conversation._id
              );

            socket
              .to(room)
              .emit(
                "message:new",
                {
                  chatMessage,
                }
              );

            if (wasResolved) {
              emitStatusChange({
                io,
                conversation,
                previousStatus,
              });
            }

            emitConversationUpdate(
              io,
              conversation,
              chatMessage
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  true,

                chatMessage,

                conversation:
                  serialiseConversation(
                    conversation
                  ),
              }
            );
          } catch (error) {
            console.error(
              "Visitor live-message error:",
              error
            );

            if (
              error.code === 11000
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  duplicate:
                    true,

                  message:
                    "This message has already been submitted",
                }
              );
            }

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  false,

                message:
                  "Unable to send the message",
              }
            );
          }
        }
      );

      /*
       * ADMIN: Send a live reply.
       */
      socket.on(
        "admin:message",
        async (
          payload = {},
          acknowledgement
        ) => {
          try {
            if (
              socket.data
                .userType !==
              "admin"
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Administrator authentication is required",
                }
              );
            }

            const conversationId =
              cleanText(
                payload.conversationId,
                100
              );

            const messageText =
              cleanText(
                payload.message,
                2000
              );

            if (
              !mongoose.isValidObjectId(
                conversationId
              )
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Invalid conversation ID",
                }
              );
            }

            if (!messageText) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "A reply is required",
                }
              );
            }

            const conversation =
              await PublicConversation.findById(
                conversationId
              );

            if (!conversation) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  message:
                    "Conversation not found",
                }
              );
            }

            if (
              conversation.status ===
              "Closed"
            ) {
              return safelyAcknowledge(
                acknowledgement,
                {
                  success:
                    false,

                  status:
                    conversation.status,

                  message:
                    "Reopen the conversation before replying",
                }
              );
            }

            const previousStatus =
              conversation.status;

            const now =
              new Date();

            const chatMessage =
              await PublicChatMessage.create(
                {
                  conversation:
                    conversation._id,

                  senderType:
                    "admin",

                  senderAdmin:
                    socket.data
                      .admin.id,

                  message:
                    messageText,

                  readByAdmin:
                    true,

                  readByAdminAt:
                    now,
                }
              );

            conversation.assignedAdmin =
              conversation.assignedAdmin ||
              socket.data.admin.id;

            conversation.status =
              "In Progress";

            conversation.resolvedAt =
              null;

            conversation.closedAt =
              null;

            conversation.lastMessage =
              messageText;

            conversation.lastMessageAt =
              now;

            conversation.lastSenderType =
              "admin";

            conversation.visitorUnreadCount =
              Number(
                conversation.visitorUnreadCount ||
                  0
              ) + 1;

            conversation.adminLastSeenAt =
              now;

            await conversation.save();

            await chatMessage.populate(
              "senderAdmin",
              "fullName email"
            );

            const room =
              conversationRoom(
                conversation._id
              );

            io.to(room).emit(
              "message:new",
              {
                chatMessage,
              }
            );

            emitStatusChange({
              io,
              conversation,
              previousStatus,

              updatedBy: {
                _id:
                  socket.data
                    .admin.id,

                fullName:
                  socket.data
                    .admin
                    .fullName,

                email:
                  socket.data
                    .admin
                    .email,
              },
            });

            emitConversationUpdate(
              io,
              conversation,
              chatMessage
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  true,

                chatMessage,

                conversation:
                  serialiseConversation(
                    conversation
                  ),
              }
            );
          } catch (error) {
            console.error(
              "Admin live-reply error:",
              error
            );

            return safelyAcknowledge(
              acknowledgement,
              {
                success:
                  false,

                message:
                  "Unable to send the reply",
              }
            );
          }
        }
      );

      /*
       * Typing indicators.
       */
      socket.on(
        "typing:start",
        (payload = {}) => {
          const conversationId =
            cleanText(
              payload.conversationId,
              100
            );

          if (
            !mongoose.isValidObjectId(
              conversationId
            )
          ) {
            return;
          }

          socket
            .to(
              conversationRoom(
                conversationId
              )
            )
            .emit(
              "typing:started",
              {
                conversationId,

                senderType:
                  socket.data
                    .userType ||
                  "visitor",
              }
            );
        }
      );

      socket.on(
        "typing:stop",
        (payload = {}) => {
          const conversationId =
            cleanText(
              payload.conversationId,
              100
            );

          if (
            !mongoose.isValidObjectId(
              conversationId
            )
          ) {
            return;
          }

          socket
            .to(
              conversationRoom(
                conversationId
              )
            )
            .emit(
              "typing:stopped",
              {
                conversationId,

                senderType:
                  socket.data
                    .userType ||
                  "visitor",
              }
            );
        }
      );

      socket.on(
        "disconnect",
        (reason) => {
          const conversationId =
            socket.data
              .conversationId;

          if (conversationId) {
            socket
              .to(
                conversationRoom(
                  conversationId
                )
              )
              .emit(
                "visitor:presence",
                {
                  conversationId,

                  online:
                    false,
                }
              );
          }

          console.log(
            `Chat socket disconnected: ${socket.id}`,
            reason
          );
        }
      );
    }
  );
};

module.exports =
  registerPublicChatSocket;