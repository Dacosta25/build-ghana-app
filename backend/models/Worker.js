const mongoose = require("mongoose");

const PROFESSIONS = [
  "Architect",
  "Carpenter",
  "Electrician",
  "Engineer",
  "General Contractor",
  "Mason",
  "Painter",
  "Plumber",
  "Tiler",
  "Welder",
];

const GHANA_REGIONS = [
  "Ahafo",
  "Ashanti",
  "Bono",
  "Bono East",
  "Central",
  "Eastern",
  "Greater Accra",
  "North East",
  "Northern",
  "Oti",
  "Savannah",
  "Upper East",
  "Upper West",
  "Volta",
  "Western",
  "Western North",
];

const PHONE_PATTERN =
  /^\+[1-9]\d{7,14}$/;

const NAME_PATTERN =
  /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u;

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const GHANA_CARD_PATTERN =
  /^GHA-\d{9}-\d$/;

const workerSchema =
  new mongoose.Schema(
    {
      fullName: {
        type: String,
        required: [
          true,
          "Full legal name is required",
        ],
        trim: true,
        minlength: [
          2,
          "Full legal name must contain at least 2 characters",
        ],
        maxlength: [
          100,
          "Full legal name cannot exceed 100 characters",
        ],
        match: [
          NAME_PATTERN,
          "Full legal name contains unsupported characters",
        ],
      },

      email: {
        type: String,
        required: [
          true,
          "Email address is required",
        ],
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: [
          150,
          "Email address cannot exceed 150 characters",
        ],
        match: [
          EMAIL_PATTERN,
          "Enter a valid email address",
        ],
        index: true,
      },

      password: {
        type: String,
        required: [
          true,
          "Password is required",
        ],
        select: false,
      },

      /*
       * Only a SHA-256 hash of the raw password-reset
       * token is stored. The raw token must only be sent
       * in the reset email.
       */
      passwordResetToken: {
        type: String,
        default: null,
        select: false,
        index: true,
      },

      passwordResetExpires: {
        type: Date,
        default: null,
        select: false,
      },

      passwordChangedAt: {
        type: Date,
        default: null,
      },

      role: {
        type: String,
        enum: {
          values: ["worker"],
          message:
            "{VALUE} is not a valid worker role",
        },
        default: "worker",
        immutable: true,
      },

      phone: {
        type: String,
        required: [
          true,
          "Phone number is required",
        ],
        unique: true,
        trim: true,
        maxlength: [
          20,
          "Phone number is too long",
        ],
        match: [
          PHONE_PATTERN,
          "Phone number must use international E.164 format",
        ],
        index: true,
      },

      altPhone: {
        type: String,
        trim: true,
        default: "",
        maxlength: [
          20,
          "Alternative phone number is too long",
        ],
        validate: {
          validator(value) {
            if (!value) {
              return true;
            }

            return (
              PHONE_PATTERN.test(value) &&
              value !== this.phone
            );
          },
          message:
            "Alternative phone number must be valid and different from the primary phone number",
        },
      },

      dateOfBirth: {
        type: Date,
        required: [
          true,
          "Date of birth is required",
        ],
        validate: {
          validator(value) {
            if (
              !(value instanceof Date) ||
              Number.isNaN(value.getTime())
            ) {
              return false;
            }

            const today = new Date();
            let age =
              today.getFullYear() -
              value.getFullYear();

            const monthDifference =
              today.getMonth() -
              value.getMonth();

            if (
              monthDifference < 0 ||
              (monthDifference === 0 &&
                today.getDate() <
                  value.getDate())
            ) {
              age -= 1;
            }

            return age >= 18 && age <= 100;
          },
          message:
            "Worker applicants must be between 18 and 100 years old",
        },
      },

      ghanaCardNumber: {
        type: String,
        required: [
          true,
          "Ghana Card number is required",
        ],
        unique: true,
        uppercase: true,
        trim: true,
        match: [
          GHANA_CARD_PATTERN,
          "Ghana Card number must use the format GHA-123456789-1",
        ],
        index: true,
      },

      passportPhoto: {
        type: String,
        required: [
          true,
          "Passport photograph is required",
        ],
        trim: true,
      },

      ghanaCardPhoto: {
        type: String,
        required: [
          true,
          "Ghana Card photograph is required",
        ],
        trim: true,
      },

      profession: {
        type: String,
        required: [
          true,
          "Profession is required",
        ],
        trim: true,
        enum: {
          values: PROFESSIONS,
          message:
            "{VALUE} is not a supported profession",
        },
        index: true,
      },

      yearsOfExperience: {
        type: Number,
        required: [
          true,
          "Years of experience is required",
        ],
        min: [
          0,
          "Years of experience cannot be negative",
        ],
        max: [
          80,
          "Years of experience cannot exceed 80",
        ],
        validate: {
          validator: Number.isInteger,
          message:
            "Years of experience must be a whole number",
        },
      },

      region: {
        type: String,
        required: [
          true,
          "Region is required",
        ],
        trim: true,
        enum: {
          values: GHANA_REGIONS,
          message:
            "{VALUE} is not a valid Ghana region",
        },
        index: true,
      },

      city: {
        type: String,
        required: [
          true,
          "City or district is required",
        ],
        trim: true,
        minlength: [
          2,
          "City or district must contain at least 2 characters",
        ],
        maxlength: [
          100,
          "City or district cannot exceed 100 characters",
        ],
      },

      address: {
        type: String,
        required: [
          true,
          "Residential address is required",
        ],
        trim: true,
        minlength: [
          5,
          "Enter a complete residential address",
        ],
        maxlength: [
          300,
          "Residential address cannot exceed 300 characters",
        ],
      },

      bio: {
        type: String,
        required: [
          true,
          "Professional description is required",
        ],
        trim: true,
        minlength: [
          20,
          "Professional description must contain at least 20 characters",
        ],
        maxlength: [
          1000,
          "Professional description cannot exceed 1,000 characters",
        ],
      },

      refereeOneName: {
        type: String,
        required: [
          true,
          "First referee name is required",
        ],
        trim: true,
        minlength: [
          2,
          "First referee name must contain at least 2 characters",
        ],
        maxlength: [
          100,
          "First referee name cannot exceed 100 characters",
        ],
        match: [
          NAME_PATTERN,
          "First referee name contains unsupported characters",
        ],
      },

      refereeOnePhone: {
        type: String,
        required: [
          true,
          "First referee phone number is required",
        ],
        trim: true,
        match: [
          PHONE_PATTERN,
          "First referee phone number must use international E.164 format",
        ],
        validate: {
          validator(value) {
            return (
              value !== this.phone &&
              value !== this.altPhone
            );
          },
          message:
            "First referee phone number cannot match the worker's phone number",
        },
      },

      refereeTwoName: {
        type: String,
        required: [
          true,
          "Second referee name is required",
        ],
        trim: true,
        minlength: [
          2,
          "Second referee name must contain at least 2 characters",
        ],
        maxlength: [
          100,
          "Second referee name cannot exceed 100 characters",
        ],
        match: [
          NAME_PATTERN,
          "Second referee name contains unsupported characters",
        ],
      },

      refereeTwoPhone: {
        type: String,
        required: [
          true,
          "Second referee phone number is required",
        ],
        trim: true,
        match: [
          PHONE_PATTERN,
          "Second referee phone number must use international E.164 format",
        ],
        validate: {
          validator(value) {
            return (
              value !== this.phone &&
              value !== this.altPhone &&
              value !== this.refereeOnePhone
            );
          },
          message:
            "Second referee phone number must be different from the worker and first referee phone numbers",
        },
      },

      acceptedTerms: {
        type: Boolean,
        required: [
          true,
          "Verification consent and Terms acceptance are required",
        ],
        validate: {
          validator(value) {
            return value === true;
          },
          message:
            "Verification consent and Terms and Conditions must be accepted",
        },
      },

      acceptedTermsAt: {
        type: Date,
        default: Date.now,
      },

      feePaid: {
        type: Boolean,
        default: false,
      },

      /*
       * workerRoutes.js and WorkerPortal.jsx use
       * registrationFee. Keep verificationFee as a
       * compatibility alias for older records/code.
       */
      registrationFee: {
        type: Number,
        default: 100,
        min: [
          0,
          "Registration fee cannot be negative",
        ],
      },

      verificationFee: {
        type: Number,
        default: 100,
        min: [
          0,
          "Verification fee cannot be negative",
        ],
      },

      paymentStatus: {
        type: String,
        enum: {
          values: [
            "Unpaid",
            "Pending",
            "Paid",
            "Failed",
            "Refunded",
          ],
          message:
            "{VALUE} is not a valid payment status",
        },
        default: "Unpaid",
        index: true,
      },

      status: {
        type: String,
        enum: {
          values: [
            "Pending",
            "Approved",
            "Rejected",
            "Suspended",
          ],
          message:
            "{VALUE} is not a valid worker registration status",
        },
        default: "Pending",
        index: true,
      },

      approvedAt: {
        type: Date,
        default: null,
      },

      rejectedAt: {
        type: Date,
        default: null,
      },

      feePaidAt: {
        type: Date,
        default: null,
      },
    },
    {
      timestamps: true,
      strict: true,
      versionKey: false,

      toJSON: {
        transform(
          document,
          returnedObject
        ) {
          delete returnedObject.password;
          delete returnedObject.passwordResetToken;
          delete returnedObject.passwordResetExpires;
          return returnedObject;
        },
      },

      toObject: {
        transform(
          document,
          returnedObject
        ) {
          delete returnedObject.password;
          delete returnedObject.passwordResetToken;
          delete returnedObject.passwordResetExpires;
          return returnedObject;
        },
      },
    }
  );

/* Keep both fee fields synchronised for new and updated records. */
workerSchema.pre("validate", function synchroniseWorkerFees(next) {
  if (
    this.registrationFee == null &&
    this.verificationFee != null
  ) {
    this.registrationFee =
      this.verificationFee;
  }

  if (
    this.verificationFee == null &&
    this.registrationFee != null
  ) {
    this.verificationFee =
      this.registrationFee;
  }

  next();
});

/* Administrator dashboard indexes. */
workerSchema.index({
  status: 1,
  createdAt: -1,
});

workerSchema.index({
  paymentStatus: 1,
  createdAt: -1,
});

workerSchema.index({
  profession: 1,
  region: 1,
  status: 1,
});

/* Secure password-reset lookup index. */
workerSchema.index({
  passwordResetToken: 1,
  passwordResetExpires: 1,
});

module.exports = mongoose.model(
  "Worker",
  workerSchema
);
