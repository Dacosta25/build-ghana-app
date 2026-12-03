const express = require("express");
const mongoose = require("mongoose");

const PublicConversation = require(
  "../models/PublicConversation"
);

const PublicChatMessage = require(
  "../models/PublicChatMessage"
);

const {
  publicChatLimiter,
} = require(
  "../middleware/securityMiddleware"
);

const {
  protect,
  requireRole,
} = require("../middleware/authMiddleware");

const router = express.Router();

const adminOnly = [
  protect,
  requireRole("admin"),
];

const allowedCategories = [
  "General Enquiry",
  "Company Services",
  "Diaspora Construction",
  "Worker Registration",
  "Project Management",
  "Payments",
  "Technical Support",
  "Other",
];

const allowedStatuses = [
  "Open",
  "In Progress",
  "Resolved",
  "Closed",
];

const visitorNamePattern =
  /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u;

const emailPattern =
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const phonePattern =
  /^\+?[0-9\s().-]{7,30}$/;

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

const normaliseEmail = (value) =>
  cleanText(
    value,
    150
  ).toLowerCase();

const isValidEmail = (email) => {
  if (!email) {
    return true;
  }

  return emailPattern.test(email);
};

const isValidPhone = (phone) => {
  if (!phone) {
    return true;
  }

  return phonePattern.test(phone);
};

const getConversationRoom = (
  conversationId
) =>
  `public-conversation:${conversationId}`;

const getVisitorCredentials = (
  req
) => ({
  visitorId: cleanText(
    req.headers["x-visitor-id"],
    150
  ),

  accessToken: cleanText(
    req.headers[
      "x-conversation-token"
    ],
    200
  ),
});

const getAdminId = (req) =>
  req.user?.id ||
  req.user?._id ||
  null;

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
  req,
  conversation,
  chatMessage = null
) => {
  const io =
    req.app.get("io");

  if (!io) {
    return;
  }

  io.to(
    "public-chat-admins"
  ).emit(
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
  req,
  conversation,
  previousStatus,
  updatedBy = null,
}) => {
  const io =
    req.app.get("io");

  if (
    !io ||
    !previousStatus ||
    previousStatus ===
      conversation.status
  ) {
    return null;
  }

  const statusPayload = {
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
  };

  io.to(
    getConversationRoom(
      conversation._id
    )
  ).emit(
    "conversation:status-changed",
    statusPayload
  );

  return statusPayload;
};

const findAuthorisedVisitorConversation =
  async (req) => {
    const conversationId =
      req.params.conversationId;

    if (
      !mongoose.isValidObjectId(
        conversationId
      )
    ) {
      return {
        error: {
          status: 400,

          message:
            "Invalid conversation ID",
        },
      };
    }

    const {
      visitorId,
      accessToken,
    } = getVisitorCredentials(req);

    if (
      !visitorId ||
      !accessToken
    ) {
      return {
        error: {
          status: 401,

          message:
            "Visitor credentials are required",
        },
      };
    }

    const conversation =
      await PublicConversation.findOne({
        _id:
          conversationId,

        visitorId,
      }).select(
        "+accessTokenHash"
      );

    if (
      !conversation ||
      !conversation.matchesAccessToken(
        accessToken
      )
    ) {
      return {
        error: {
          status: 403,

          message:
            "You do not have permission to access this conversation",
        },
      };
    }

    return {
      conversation,
    };
  };

/*
 * PUBLIC: Start a new enquiry conversation
 */
router.post(
  "/conversations",
  publicChatLimiter,
  async (req, res) => {
    let createdConversation =
      null;

    try {
      const visitorId =
        cleanText(
          req.body.visitorId,
          150
        );

      const visitorName =
        cleanText(
          req.body.visitorName,
          100
        );

      const visitorEmail =
        normaliseEmail(
          req.body.visitorEmail
        );

      const visitorPhone =
        cleanText(
          req.body.visitorPhone,
          30
        );

      const enquiryCategory =
        cleanText(
          req.body.enquiryCategory,
          100
        );

      const initialMessage =
        cleanText(
          req.body.message,
          2000
        );

      if (!visitorId) {
        return res.status(400).json({
          message:
            "A visitor ID is required",
        });
      }

      if (
        visitorId.length < 8
      ) {
        return res.status(400).json({
          message:
            "Invalid visitor ID",
        });
      }

      if (!visitorName) {
        return res.status(400).json({
          message:
            "Your name is required",
        });
      }

      if (
        visitorName.length < 2
      ) {
        return res.status(400).json({
          message:
            "Your name must contain at least 2 characters",
        });
      }

      if (
        !visitorNamePattern.test(
          visitorName
        )
      ) {
        return res.status(400).json({
          message:
            "Your name contains unsupported characters",
        });
      }

      if (
        !visitorEmail &&
        !visitorPhone
      ) {
        return res.status(400).json({
          message:
            "An email address or phone number is required",
        });
      }

      if (
        !isValidEmail(
          visitorEmail
        )
      ) {
        return res.status(400).json({
          message:
            "Enter a valid email address",
        });
      }

      if (
        !isValidPhone(
          visitorPhone
        )
      ) {
        return res.status(400).json({
          message:
            "Enter a valid phone number",
        });
      }

      if (
        !allowedCategories.includes(
          enquiryCategory
        )
      ) {
        return res.status(400).json({
          message:
            "Select a valid enquiry category",
        });
      }

      if (!initialMessage) {
        return res.status(400).json({
          message:
            "Enter your enquiry before starting the chat",
        });
      }

      const accessToken =
        PublicConversation.createAccessToken();

      const accessTokenHash =
        PublicConversation.hashAccessToken(
          accessToken
        );

      const conversationStartedAt =
        new Date();

      createdConversation =
        await PublicConversation.create({
          visitorId,

          visitorName,

          visitorEmail,

          visitorPhone,

          enquiryCategory,

          accessTokenHash,

          status:
            "Open",

          lastMessage:
            initialMessage,

          lastMessageAt:
            conversationStartedAt,

          lastSenderType:
            "visitor",

          adminUnreadCount:
            1,

          visitorUnreadCount:
            0,

          visitorLastSeenAt:
            conversationStartedAt,
        });

      const message =
        await PublicChatMessage.create({
          conversation:
            createdConversation._id,

          senderType:
            "visitor",

          message:
            initialMessage,

          readByVisitor:
            true,

          readByVisitorAt:
            conversationStartedAt,
        });

      emitConversationUpdate(
        req,
        createdConversation,
        message
      );

      return res.status(201).json({
        message:
          "Your enquiry conversation has started",

        visitorId,

        conversationId:
          createdConversation._id,

        accessToken,

        conversation:
          serialiseConversation(
            createdConversation
          ),

        initialMessage:
          message,
      });
    } catch (error) {
      console.error(
        "Start public conversation error:",
        error
      );

      if (
        createdConversation?._id
      ) {
        try {
          await PublicChatMessage.deleteMany({
            conversation:
              createdConversation._id,
          });

          await PublicConversation.findByIdAndDelete(
            createdConversation._id
          );
        } catch (cleanupError) {
          console.error(
            "Public conversation cleanup error:",
            cleanupError
          );
        }
      }

      if (
        error.name ===
        "ValidationError"
      ) {
        return res.status(400).json({
          message: Object.values(
            error.errors
          )
            .map(
              (validationError) =>
                validationError.message
            )
            .join(", "),
        });
      }

      return res.status(500).json({
        message:
          "Unable to start the enquiry conversation",
      });
    }
  }
);

/*
 * PUBLIC: Restore one visitor conversation
 */
router.get(
  "/conversations/:conversationId",
  publicChatLimiter,
  async (req, res) => {
    try {
      const result =
        await findAuthorisedVisitorConversation(
          req
        );

      if (result.error) {
        return res
          .status(
            result.error.status
          )
          .json({
            message:
              result.error.message,
          });
      }

      const conversation =
        result.conversation;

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

      emitConversationUpdate(
        req,
        conversation
      );

      return res.status(200).json({
        conversation:
          serialiseConversation(
            conversation
          ),
      });
    } catch (error) {
      console.error(
        "Restore public conversation error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to restore the conversation",
      });
    }
  }
);

/*
 * PUBLIC: Retrieve visitor message history
 */
router.get(
  "/conversations/:conversationId/messages",
  publicChatLimiter,
  async (req, res) => {
    try {
      const result =
        await findAuthorisedVisitorConversation(
          req
        );

      if (result.error) {
        return res
          .status(
            result.error.status
          )
          .json({
            message:
              result.error.message,
          });
      }

      const conversation =
        result.conversation;

      const messages =
        await PublicChatMessage.find({
          conversation:
            conversation._id,
        })
          .select(
            [
              "conversation",
              "senderType",
              "message",
              "clientMessageId",
              "readByVisitor",
              "readByAdmin",
              "deliveryStatus",
              "createdAt",
              "updatedAt",
            ].join(" ")
          )
          .sort({
            createdAt: 1,
          })
          .lean();

      return res.status(200).json({
        conversationId:
          conversation._id,

        totalMessages:
          messages.length,

        messages,
      });
    } catch (error) {
      console.error(
        "Get visitor messages error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to retrieve conversation messages",
      });
    }
  }
);

/*
 * PUBLIC: Send a visitor message through REST
 */
router.post(
  "/conversations/:conversationId/messages",
  publicChatLimiter,
  async (req, res) => {
    try {
      const result =
        await findAuthorisedVisitorConversation(
          req
        );

      if (result.error) {
        return res
          .status(
            result.error.status
          )
          .json({
            message:
              result.error.message,
          });
      }

      const conversation =
        result.conversation;

      if (
        conversation.status ===
        "Closed"
      ) {
        return res.status(400).json({
          message:
            "This conversation has been closed",
        });
      }

      const messageText =
        cleanText(
          req.body.message,
          2000
        );

      const clientMessageId =
        cleanText(
          req.body.clientMessageId,
          150
        );

      if (!messageText) {
        return res.status(400).json({
          message:
            "A message is required",
        });
      }

      if (clientMessageId) {
        const existingMessage =
          await PublicChatMessage.findOne({
            conversation:
              conversation._id,

            clientMessageId,
          });

        if (existingMessage) {
          return res.status(200).json({
            message:
              "Message already received",

            duplicate:
              true,

            chatMessage:
              existingMessage,

            conversation:
              serialiseConversation(
                conversation
              ),
          });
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
        await PublicChatMessage.create({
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
        });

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

      const io =
        req.app.get("io");

      if (io) {
        io.to(
          getConversationRoom(
            conversation._id
          )
        ).emit(
          "message:new",
          {
            chatMessage,
          }
        );
      }

      if (wasResolved) {
        emitStatusChange({
          req,
          conversation,
          previousStatus,
        });
      }

      emitConversationUpdate(
        req,
        conversation,
        chatMessage
      );

      return res.status(201).json({
        message:
          "Message sent successfully",

        chatMessage,

        conversation:
          serialiseConversation(
            conversation
          ),
      });
    } catch (error) {
      console.error(
        "Send visitor message error:",
        error
      );

      if (
        error.code === 11000
      ) {
        return res.status(409).json({
          message:
            "This message has already been submitted",
        });
      }

      if (
        error.name ===
        "ValidationError"
      ) {
        return res.status(400).json({
          message: Object.values(
            error.errors
          )
            .map(
              (validationError) =>
                validationError.message
            )
            .join(", "),
        });
      }

      return res.status(500).json({
        message:
          "Unable to send the message",
      });
    }
  }
);

/*
 * ADMIN: Retrieve all public conversations
 */
router.get(
  "/admin/conversations",
  ...adminOnly,
  async (req, res) => {
    try {
      const status =
        cleanText(
          req.query.status,
          30
        );

      const query = {};

      if (
        status &&
        status !== "All"
      ) {
        if (
          !allowedStatuses.includes(
            status
          )
        ) {
          return res.status(400).json({
            message:
              "Invalid conversation status",
          });
        }

        query.status =
          status;
      }

      const conversations =
        await PublicConversation.find(
          query
        )
          .populate(
            "assignedAdmin",
            "fullName email"
          )
          .sort({
            lastMessageAt: -1,
          })
          .lean();

      const totalUnread =
        conversations.reduce(
          (
            total,
            conversation
          ) =>
            total +
            Number(
              conversation.adminUnreadCount ||
                0
            ),
          0
        );

      return res.status(200).json({
        totalConversations:
          conversations.length,

        totalUnread,

        conversations,
      });
    } catch (error) {
      console.error(
        "Get admin conversations error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to retrieve live-support conversations",
      });
    }
  }
);

/*
 * ADMIN: Retrieve messages for one conversation
 */
router.get(
  "/admin/conversations/:conversationId/messages",
  ...adminOnly,
  async (req, res) => {
    try {
      const {
        conversationId,
      } = req.params;

      if (
        !mongoose.isValidObjectId(
          conversationId
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid conversation ID",
        });
      }

      const conversation =
        await PublicConversation.findById(
          conversationId
        ).populate(
          "assignedAdmin",
          "fullName email"
        );

      if (!conversation) {
        return res.status(404).json({
          message:
            "Conversation not found",
        });
      }

      const previousStatus =
        conversation.status;

      const now =
        new Date();

      conversation.adminUnreadCount =
        0;

      conversation.adminLastSeenAt =
        now;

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
            conversation._id,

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

      const messages =
        await PublicChatMessage.find({
          conversation:
            conversation._id,
        })
          .populate(
            "senderAdmin",
            "fullName email"
          )
          .sort({
            createdAt: 1,
          });

      if (
        previousStatus !==
        conversation.status
      ) {
        emitStatusChange({
          req,
          conversation,
          previousStatus,

          updatedBy:
            conversation.assignedAdmin ||
            null,
        });
      }

      emitConversationUpdate(
        req,
        conversation
      );

      return res.status(200).json({
        conversation,

        totalMessages:
          messages.length,

        messages,
      });
    } catch (error) {
      console.error(
        "Get admin conversation messages error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to retrieve conversation messages",
      });
    }
  }
);

/*
 * ADMIN: Reply to a public enquiry through REST
 */
router.post(
  "/admin/conversations/:conversationId/messages",
  ...adminOnly,
  async (req, res) => {
    try {
      const {
        conversationId,
      } = req.params;

      const adminId =
        getAdminId(req);

      if (!adminId) {
        return res.status(401).json({
          message:
            "Administrator authentication is required",
        });
      }

      if (
        !mongoose.isValidObjectId(
          conversationId
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid conversation ID",
        });
      }

      const messageText =
        cleanText(
          req.body.message,
          2000
        );

      if (!messageText) {
        return res.status(400).json({
          message:
            "A reply message is required",
        });
      }

      const conversation =
        await PublicConversation.findById(
          conversationId
        );

      if (!conversation) {
        return res.status(404).json({
          message:
            "Conversation not found",
        });
      }

      if (
        conversation.status ===
        "Closed"
      ) {
        return res.status(400).json({
          message:
            "Reopen the conversation before replying",
        });
      }

      const previousStatus =
        conversation.status;

      const now =
        new Date();

      const chatMessage =
        await PublicChatMessage.create({
          conversation:
            conversation._id,

          senderType:
            "admin",

          senderAdmin:
            adminId,

          message:
            messageText,

          readByAdmin:
            true,

          readByAdminAt:
            now,
        });

      conversation.assignedAdmin =
        conversation.assignedAdmin ||
        adminId;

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

      const io =
        req.app.get("io");

      if (io) {
        io.to(
          getConversationRoom(
            conversation._id
          )
        ).emit(
          "message:new",
          {
            chatMessage,
          }
        );
      }

      if (
        previousStatus !==
        conversation.status
      ) {
        emitStatusChange({
          req,
          conversation,
          previousStatus,

          updatedBy: {
            _id:
              adminId,

            fullName:
              req.user?.fullName ||
              req.user?.name ||
              "",

            email:
              req.user?.email ||
              "",
          },
        });
      }

      emitConversationUpdate(
        req,
        conversation,
        chatMessage
      );

      return res.status(201).json({
        message:
          "Reply sent successfully",

        chatMessage,

        conversation:
          serialiseConversation(
            conversation
          ),
      });
    } catch (error) {
      console.error(
        "Send admin reply error:",
        error
      );

      if (
        error.name ===
        "ValidationError"
      ) {
        return res.status(400).json({
          message: Object.values(
            error.errors
          )
            .map(
              (validationError) =>
                validationError.message
            )
            .join(", "),
        });
      }

      return res.status(500).json({
        message:
          "Unable to send the reply",
      });
    }
  }
);

/*
 * ADMIN: Update conversation status
 */
router.patch(
  "/admin/conversations/:conversationId/status",
  ...adminOnly,
  async (req, res) => {
    try {
      const {
        conversationId,
      } = req.params;

      const adminId =
        getAdminId(req);

      if (!adminId) {
        return res.status(401).json({
          message:
            "Administrator authentication is required",
        });
      }

      const status =
        cleanText(
          req.body.status,
          30
        );

      if (
        !mongoose.isValidObjectId(
          conversationId
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid conversation ID",
        });
      }

      if (
        !allowedStatuses.includes(
          status
        )
      ) {
        return res.status(400).json({
          message:
            "Invalid conversation status",
        });
      }

      const conversation =
        await PublicConversation.findById(
          conversationId
        );

      if (!conversation) {
        return res.status(404).json({
          message:
            "Conversation not found",
        });
      }

      const previousStatus =
        conversation.status;

      const now =
        new Date();

      conversation.status =
        status;

      conversation.assignedAdmin =
        conversation.assignedAdmin ||
        adminId;

      conversation.resolvedAt =
        status === "Resolved"
          ? now
          : null;

      conversation.closedAt =
        status === "Closed"
          ? now
          : null;

      await conversation.save();

      await conversation.populate(
        "assignedAdmin",
        "fullName email"
      );

      const updatedBy =
        conversation.assignedAdmin
          ? {
              _id:
                conversation
                  .assignedAdmin._id,

              fullName:
                conversation
                  .assignedAdmin
                  .fullName,

              email:
                conversation
                  .assignedAdmin
                  .email,
            }
          : {
              _id:
                adminId,

              fullName:
                req.user?.fullName ||
                req.user?.name ||
                "",

              email:
                req.user?.email ||
                "",
            };

      const statusPayload =
        emitStatusChange({
          req,
          conversation,
          previousStatus,
          updatedBy,
        });

      emitConversationUpdate(
        req,
        conversation
      );

      return res.status(200).json({
        message:
          `Conversation marked as ${status}`,

        conversation,

        statusChange:
          statusPayload,
      });
    } catch (error) {
      console.error(
        "Update conversation status error:",
        error
      );

      if (
        error.name ===
        "ValidationError"
      ) {
        return res.status(400).json({
          message: Object.values(
            error.errors
          )
            .map(
              (validationError) =>
                validationError.message
            )
            .join(", "),
        });
      }

      return res.status(500).json({
        message:
          "Unable to update conversation status",
      });
    }
  }
);

module.exports = router;