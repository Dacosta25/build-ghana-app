const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema(
  {
    projectName: {
      type: String,
      required: true,
      trim: true,
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Diaspora",
      required: true,
    },

    projectLocation: {
      type: String,
      required: true,
      trim: true,
    },

    projectType: {
      type: String,
      required: true,
      trim: true,
    },

    projectStatus: {
      type: String,

      enum: [
        "Planning",
        "Foundation",
        "Block Work",
        "Roofing",
        "Electrical",
        "Plumbing",
        "Finishing",
        "Completed",
      ],

      default: "Planning",
    },

    progress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0,
    },

    projectPhotos: [
      {
        type: String,
        trim: true,
      },
    ],

    updates: [
      {
        title: {
          type: String,
          required: true,
          trim: true,
        },

        description: {
          type: String,
          required: true,
          trim: true,
        },

        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    expenses: [
      {
        description: {
          type: String,
          required: true,
          trim: true,
        },

        amount: {
          type: Number,
          required: true,
          min: 0,
        },

        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    paymentRequests: [
      {
        amount: {
          type: Number,
          required: true,
          min: 0,
        },

        method: {
          type: String,
          required: true,
          trim: true,
        },

        reference: {
          type: String,
          required: true,
          trim: true,
        },

        receipt: {
          type: String,
          default: "",
          trim: true,
        },

        status: {
          type: String,

          enum: [
            "Pending",
            "Rejected",
          ],

          default: "Pending",
        },

        rejectionReason: {
          type: String,
          default: "",
          trim: true,
        },

        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    notifications: [
      {
        message: {
          type: String,
          required: true,
          trim: true,
        },

        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    payments: [
      {
        amount: {
          type: Number,
          required: true,
          min: 0,
        },

        method: {
          type: String,
          required: true,
          trim: true,
        },

        reference: {
          type: String,
          required: true,
          trim: true,
        },

        date: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    commission: {
  rate: {
    type: Number,
    min: 5,
    max: 10,
    default: 5,
  },

  basisAmount: {
    type: Number,
    min: 0,
    default: 0,
  },

  totalAmount: {
    type: Number,
    min: 0,
    default: 0,
  },

  paidAmount: {
    type: Number,
    min: 0,
    default: 0,
  },

  outstandingAmount: {
    type: Number,
    min: 0,
    default: 0,
  },

  status: {
    type: String,

    enum: [
      "Pending",
      "Partially Paid",
      "Paid",
    ],

    default: "Pending",
  },

  payments: [
    {
      amount: {
        type: Number,
        required: true,
        min: 0,
      },

      method: {
        type: String,
        required: true,
        trim: true,
      },

      reference: {
        type: String,
        required: true,
        trim: true,
      },

      notes: {
        type: String,
        default: "",
        trim: true,
      },

      paidAt: {
        type: Date,
        default: Date.now,
      },

      recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Admin",
        default: null,
      },
    },
  ],

  calculatedAt: {
    type: Date,
    default: null,
  },

  fullyPaidAt: {
    type: Date,
    default: null,
  },
},

    assignedWorkers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Worker",
      },
    ],

    /*
     * Stores each assigned Worker's decision
     * for this project.
     */
    workerResponses: [
      {
        worker: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Worker",
          required: true,
        },

        status: {
          type: String,

          enum: [
            "Pending",
            "Accepted",
            "Rejected",
          ],

          default: "Pending",
        },

        respondedAt: {
          type: Date,
          default: null,
        },
      },
    ],

    startDate: {
      type: Date,
      default: null,
    },

    expectedEndDate: {
      type: Date,
      default: null,
    },

    budget: {
      type: Number,
      min: 0,
      default: 0,
    },

    notes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "Project",
  projectSchema
);