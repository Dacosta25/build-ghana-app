const mongoose = require("mongoose");

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const NAME_PATTERN =
  /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u;

const adminSchema =
  new mongoose.Schema(
    {
      fullName: {
        type: String,

        required: [
          true,
          "Administrator name is required",
        ],

        trim: true,

        minlength: [
          2,
          "Administrator name must contain at least 2 characters",
        ],

        maxlength: [
          100,
          "Administrator name cannot exceed 100 characters",
        ],

        match: [
          NAME_PATTERN,
          "Administrator name contains unsupported characters",
        ],
      },

      email: {
        type: String,

        required: [
          true,
          "Administrator email is required",
        ],

        unique: true,
        lowercase: true,
        trim: true,

        maxlength: [
          150,
          "Administrator email cannot exceed 150 characters",
        ],

        match: [
          EMAIL_PATTERN,
          "Enter a valid administrator email address",
        ],

        index: true,
      },

      password: {
        type: String,

        required: [
          true,
          "Administrator password is required",
        ],

        /*
         * The stored value is a bcrypt hash.
         * Authentication queries must explicitly use:
         *
         * .select("+password")
         */
        select: false,
      },

      role: {
        type: String,

        enum: {
          values: [
            "admin",
          ],

          message:
            "{VALUE} is not a valid administrator role",
        },

        default: "admin",
        immutable: true,
      },

      isActive: {
        type: Boolean,
        default: true,
        index: true,
      },

      lastLogin: {
        type: Date,
        default: null,
      },

      lastLoginIp: {
        type: String,
        trim: true,
        default: "",
        select: false,
      },

      passwordChangedAt: {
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
          delete returnedObject.lastLoginIp;

          return returnedObject;
        },
      },

      toObject: {
        transform(
          document,
          returnedObject
        ) {
          delete returnedObject.password;
          delete returnedObject.lastLoginIp;

          return returnedObject;
        },
      },
    }
  );

adminSchema.index({
  isActive: 1,
  createdAt: -1,
});

module.exports = mongoose.model(
  "Admin",
  adminSchema
);