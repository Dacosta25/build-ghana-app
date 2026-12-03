const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        "Authentication",
        "Registration",
        "Project",
        "Worker Assignment",
        "Client Payment",
        "Commission",
        "Expense",
        "System",
      ],
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    outcome: {
      type: String,
      enum: ["Success", "Failed"],
      default: "Success",
      index: true,
    },
    actor: {
      id: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
        index: true,
      },
      role: {
        type: String,
        default: "system",
        trim: true,
      },
      name: {
        type: String,
        default: "System",
        trim: true,
      },
      email: {
        type: String,
        default: "",
        lowercase: true,
        trim: true,
      },
    },
    target: {
      type: {
        type: String,
        required: true,
        enum: ["Project", "Client", "Worker", "Payment", "Commission", "System"],
        index: true,
      },
      id: {
        type: mongoose.Schema.Types.ObjectId,
        default: null,
        index: true,
      },
      name: {
        type: String,
        default: "",
        trim: true,
      },
    },
    before: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    after: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    request: {
      ipAddress: {
        type: String,
        default: "",
      },
      method: {
        type: String,
        default: "",
      },
      path: {
        type: String,
        default: "",
      },
      userAgent: {
        type: String,
        default: "",
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ category: 1, createdAt: -1 });
auditLogSchema.index({ "target.id": 1, createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
