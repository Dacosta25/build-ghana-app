const mongoose = require("mongoose");

const COUNTRY_CODES = [
  "GB", "US", "CA", "BE", "DE", "NL", "FR", "IE", "IT", "ES",
  "NO", "SE", "DK", "CH", "GH", "NG", "ZA", "AU", "NZ",
];

const COUNTRIES = [
  "United Kingdom", "United States", "Canada", "Belgium", "Germany",
  "Netherlands", "France", "Ireland", "Italy", "Spain", "Norway",
  "Sweden", "Denmark", "Switzerland", "Ghana", "Nigeria",
  "South Africa", "Australia", "New Zealand",
];

const GHANA_REGIONS = [
  "Ahafo", "Ashanti", "Bono", "Bono East", "Central", "Eastern",
  "Greater Accra", "North East", "Northern", "Oti", "Savannah",
  "Upper East", "Upper West", "Volta", "Western", "Western North",
];

const PROJECT_TYPES = [
  "Build Family Home", "Build Retirement Home", "Build Rental Property",
  "Build Commercial Property", "Apartment Building", "Guest House Project",
  "Property Extension", "Renovation", "Land Development", "Other",
];

const diasporaSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
      minlength: [2, "Full name must contain at least 2 characters"],
      maxlength: [100, "Full name cannot exceed 100 characters"],
      match: [
        /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u,
        "Full name contains unsupported characters",
      ],
    },

    email: {
      type: String,
      required: [true, "Email address is required"],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [150, "Email address cannot exceed 150 characters"],
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
        "Enter a valid email address",
      ],
      index: true,
    },

    phone: {
      type: String,
      required: [true, "Phone number is required"],
      unique: true,
      trim: true,
      maxlength: [20, "Phone number is too long"],
      match: [
        /^\+[1-9]\d{7,14}$/,
        "Phone number must use international E.164 format",
      ],
      index: true,
    },

    country: {
      type: String,
      required: [true, "Country of residence is required"],
      trim: true,
      enum: {
        values: COUNTRIES,
        message: "{VALUE} is not a supported country",
      },
    },

    countryCode: {
      type: String,
      required: [true, "Country code is required"],
      uppercase: true,
      trim: true,
      enum: {
        values: COUNTRY_CODES,
        message: "{VALUE} is not a supported country code",
      },
    },

    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      minlength: [2, "City must contain at least 2 characters"],
      maxlength: [100, "City cannot exceed 100 characters"],
    },

    projectLocation: {
      type: String,
      required: [true, "Project location is required"],
      trim: true,
      enum: {
        values: GHANA_REGIONS,
        message: "{VALUE} is not a valid Ghana region",
      },
    },

    reasonForJoining: {
      type: String,
      required: [true, "Project purpose is required"],
      trim: true,
      enum: {
        values: PROJECT_TYPES,
        message: "{VALUE} is not a valid project purpose",
      },
    },

    profilePhoto: {
      type: String,
      trim: true,
      default: "",
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      select: false,
    },

    /*
     * Only a SHA-256 hash of the raw password-reset token is stored.
     * Both fields are hidden from normal queries and API responses.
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

    acceptedTerms: {
      type: Boolean,
      required: [true, "Terms acceptance is required"],
      validate: {
        validator(value) {
          return value === true;
        },
        message: "Terms and Conditions and Privacy Policy must be accepted",
      },
    },

    acceptedTermsAt: {
      type: Date,
      default: Date.now,
    },

    role: {
      type: String,
      enum: {
        values: ["client"],
        message: "{VALUE} is not a valid diaspora account role",
      },
      default: "client",
      immutable: true,
    },

    feePaid: {
      type: Boolean,
      default: false,
    },

    registrationFee: {
      type: Number,
      default: 1000,
      min: [0, "Registration fee cannot be negative"],
    },

    paymentStatus: {
      type: String,
      enum: {
        values: ["Unpaid", "Pending", "Paid", "Failed", "Refunded"],
        message: "{VALUE} is not a valid payment status",
      },
      default: "Unpaid",
      index: true,
    },

    status: {
      type: String,
      enum: {
        values: ["Pending", "Approved", "Rejected", "Suspended"],
        message: "{VALUE} is not a valid registration status",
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
      transform(document, returnedObject) {
        delete returnedObject.password;
        delete returnedObject.passwordResetToken;
        delete returnedObject.passwordResetExpires;
        return returnedObject;
      },
    },

    toObject: {
      transform(document, returnedObject) {
        delete returnedObject.password;
        delete returnedObject.passwordResetToken;
        delete returnedObject.passwordResetExpires;
        return returnedObject;
      },
    },
  }
);

/* Administrator dashboard indexes. */
diasporaSchema.index({
  status: 1,
  createdAt: -1,
});

diasporaSchema.index({
  paymentStatus: 1,
  createdAt: -1,
});

/* Password reset lookup and automatic expiry filtering index. */
diasporaSchema.index({
  passwordResetToken: 1,
  passwordResetExpires: 1,
});

module.exports = mongoose.model("Diaspora", diasporaSchema);
