const mongoose = require("mongoose");

const publicChatMessageSchema =
  new mongoose.Schema(
    {
      conversation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "PublicConversation",
        required: true,
        index: true,
      },

      senderType: {
        type: String,
        required: true,
        enum: [
          "visitor",
          "admin",
          "system",
        ],
      },

      senderAdmin: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
        default: null,
      },

      message: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000,
      },

      readByVisitor: {
        type: Boolean,
        default: false,
      },

      readByAdmin: {
        type: Boolean,
        default: false,
      },

      readByVisitorAt: {
        type: Date,
        default: null,
      },

      readByAdminAt: {
        type: Date,
        default: null,
      },

      clientMessageId: {
        type: String,
        trim: true,
        default: "",
      },

      deliveryStatus: {
        type: String,
        enum: [
          "Sent",
          "Delivered",
          "Read",
        ],
        default: "Sent",
      },
    },
    {
      timestamps: true,
    }
  );

publicChatMessageSchema.index({
  conversation: 1,
  createdAt: 1,
});

publicChatMessageSchema.index(
  {
    conversation: 1,
    clientMessageId: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      clientMessageId: {
        $type: "string",
        $ne: "",
      },
    },
  }
);

publicChatMessageSchema.pre(
  "validate",
  function setInitialReadStatus() {
    const now = new Date();

    if (this.senderType === "visitor") {
      this.readByVisitor = true;

      this.readByVisitorAt =
        this.readByVisitorAt ||
        now;
    }

    if (this.senderType === "admin") {
      this.readByAdmin = true;

      this.readByAdminAt =
        this.readByAdminAt ||
        now;
    }

    if (this.senderType === "system") {
      this.readByVisitor = true;
      this.readByAdmin = true;

      this.readByVisitorAt =
        this.readByVisitorAt ||
        now;

      this.readByAdminAt =
        this.readByAdminAt ||
        now;

      this.deliveryStatus = "Read";
    }
  }
);

module.exports = mongoose.model(
  "PublicChatMessage",
  publicChatMessageSchema
);