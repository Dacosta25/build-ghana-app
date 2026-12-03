const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Admin = require(
  "../models/Admin"
);

const {
  loginLimiter,
} = require(
  "../middleware/securityMiddleware"
);

const router = express.Router();

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const INVALID_CREDENTIALS_MESSAGE =
  "Invalid email address or password";

/*
 * ADMIN: Sign in to the administration portal
 */
router.post(
  "/login",
  loginLimiter,
  async (req, res) => {
    try {
      const email =
        typeof req.body.email ===
        "string"
          ? req.body.email
              .trim()
              .toLowerCase()
          : "";

      /*
       * Do not trim passwords because spaces may be
       * intentional parts of a passphrase.
       */
      const password =
        typeof req.body.password ===
        "string"
          ? req.body.password
          : "";

      /*
       * Validate required credentials.
       */
      if (!email || !password) {
        return res.status(400).json({
          message:
            "Email address and password are required",
        });
      }

      /*
       * Invalid email formats use the same response
       * as incorrect credentials.
       */
      if (
        email.length > 150 ||
        !EMAIL_PATTERN.test(email)
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * The registration rules cap passwords at
       * 128 characters.
       */
      if (
        password.length > 128
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * Password is excluded from normal Admin
       * queries by select:false, so it must be
       * requested explicitly during authentication.
       */
      const admin =
        await Admin.findOne({
          email,
        }).select(
          "+password"
        );

      /*
       * Do not reveal whether the account exists.
       */
      if (
        !admin ||
        !admin.password
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      const validPassword =
        await bcrypt.compare(
          password,
          admin.password
        );

      /*
       * Use the same error for an incorrect password.
       */
      if (!validPassword) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * Confirm that the account has the required
       * administrator role.
       */
      if (
        admin.role !== "admin"
      ) {
        return res.status(403).json({
          message:
            "This account is not authorised for administration",
        });
      }

      /*
       * Prevent disabled administrator accounts
       * from signing in.
       */
      if (!admin.isActive) {
        return res.status(403).json({
          message:
            "This administrator account is not currently available for sign-in",
        });
      }

      const jwtSecret =
        process.env.JWT_SECRET;

      if (!jwtSecret) {
        console.error(
          "Admin login configuration error: JWT_SECRET is missing"
        );

        return res.status(500).json({
          message:
            "Authentication is temporarily unavailable",
        });
      }

      /*
       * Update audit information before returning
       * the successful response.
       */
      const loginTime =
        new Date();

      admin.lastLogin =
        loginTime;

      admin.lastLoginIp =
        req.ip || "";

      await admin.save({
        validateModifiedOnly:
          true,
      });

      /*
       * The same JWT_SECRET must be used by the
       * authentication middleware and Socket.IO.
       */
      const token =
        jwt.sign(
          {
            id:
              admin._id.toString(),

            role:
              "admin",

            email:
              admin.email,

            fullName:
              admin.fullName,
          },
          jwtSecret,
          {
            expiresIn:
              process.env
                .ADMIN_JWT_EXPIRES_IN ||
              process.env
                .JWT_EXPIRES_IN ||
              "8h",
          }
        );

      return res.status(200).json({
        message:
          "Administrator login successful",

        token,

        admin: {
          _id:
            admin._id,

          fullName:
            admin.fullName,

          email:
            admin.email,

          role:
            admin.role,

          isActive:
            admin.isActive,

          lastLogin:
            admin.lastLogin,
        },
      });
    } catch (error) {
      console.error(
        "Administrator login error:",
        error
      );

      return res.status(500).json({
        message:
          "Unable to log in. Please try again.",
      });
    }
  }
);

module.exports = router;