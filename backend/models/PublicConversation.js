const mongoose = require("mongoose");
const crypto = require("crypto");

const publicConversationSchema =
  new mongoose.Schema(
    {
      visitorId: {
        type: String,
        required: true,
        trim: true,
        index: true,
      },

      visitorName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100,
      },

      visitorEmail: {
        type: String,
        trim: true,
        lowercase: true,
        maxlength: 150,
        default: "",
      },

      visitorPhone: {
        type: String,
        trim: true,
        maxlength: 30,
        default: "",
      },

      enquiryCategory: {
        type: String,
        required: true,
        enum: [
          "General Enquiry",
          "Company Services",
          "Diaspora Construction",
          "Worker Registration",
          "Project Management",
          "Payments",
          "Technical Support",
          "Other",
        ],
        default: "General Enquiry",
      },

      status: {
        type: String,
        enum: [
          "Open",
          "In Progress",
          "Resolved",
          "Closed",
        ],
        default: "Open",
        index: true,
      },

      accessTokenHash: {
        type: String,
        required: true,
        select: false,
      },

      assignedAdmin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
        default: null,
      },

      lastMessage: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
      },

      lastMessageAt: {
        type: Date,
        default: Date.now,
        index: true,
      },

      lastSenderType: {
        type: String,
        enum: [
          "visitor",
          "admin",
          "system",
          null,
        ],
        default: null,
      },

      adminUnreadCount: {
        type: Number,
        default: 0,
        min: 0,
      },

      visitorUnreadCount: {
        type: Number,
        default: 0,
        min: 0,
      },

      visitorLastSeenAt: {
        type: Date,
        default: null,
      },

      adminLastSeenAt: {
        type: Date,
        default: null,
      },

      resolvedAt: {
        type: Date,
        default: null,
      },

      closedAt: {
        type: Date,
        default: null,
      },
    },
    {
      timestamps: true,
    }
  );

publicConversationSchema.index({
  status: 1,
  lastMessageAt: -1,
});

publicConversationSchema.index({
  visitorEmail: 1,
  createdAt: -1,
});

publicConversationSchema.statics.createAccessToken =
  function createAccessToken() {
    return crypto
      .randomBytes(32)
      .toString("hex");
  };

publicConversationSchema.statics.hashAccessToken =
  function hashAccessToken(accessToken) {
    return crypto
      .createHash("sha256")
      .update(accessToken)
      .digest("hex");
  };

publicConversationSchema.methods.matchesAccessToken =
  function matchesAccessToken(accessToken) {
    if (!accessToken) {
      return false;
    }

    const suppliedHash = crypto
      .createHash("sha256")
      .update(accessToken)
      .digest();

    const storedHash = Buffer.from(
      this.accessTokenHash,
      "hex"
    );

    if (
      suppliedHash.length !==
      storedHash.length
    ) {
      return false;
    }

    return crypto.timingSafeEqual(
      suppliedHash,
      storedHash
    );
  };

module.exports = mongoose.model(
  "PublicConversation",
  publicConversationSchema
);