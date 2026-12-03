const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Diaspora = require(
  "../models/Diaspora"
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
 * CLIENT: Sign in to the client portal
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
       * Never trim the password. Spaces may be
       * intentional parts of a passphrase.
       */
      const password =
        typeof req.body.password ===
        "string"
          ? req.body.password
          : "";

      if (!email || !password) {
        return res.status(400).json({
          message:
            "Email address and password are required",
        });
      }

      if (
        email.length > 150 ||
        !EMAIL_PATTERN.test(email)
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      if (password.length > 128) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * Password is excluded from normal queries by
       * the Diaspora schema, so it must be selected
       * explicitly for authentication.
       */
      const client =
        await Diaspora.findOne({
          email,
        }).select(
          "+password"
        );

      /*
       * Return the same response for an unknown email
       * and an incorrect password.
       */
      if (
        !client ||
        !client.password
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      const validPassword =
        await bcrypt.compare(
          password,
          client.password
        );

      if (!validPassword) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * Only approved clients may access the portal.
       * Keep the response general instead of exposing
       * detailed internal review information.
       */
      if (
        client.status !==
        "Approved"
      ) {
        return res.status(403).json({
          message:
            "Your account is not currently available for sign-in",

          status:
            client.status,
        });
      }

      /*
       * Protect against a record with an unexpected
       * role if legacy data exists.
       */
      if (
        client.role &&
        client.role !== "client"
      ) {
        return res.status(403).json({
          message:
            "Your account is not authorised for the client portal",
        });
      }

      const jwtSecret =
        process.env.JWT_SECRET;

      if (!jwtSecret) {
        console.error(
          "Client login configuration error: JWT_SECRET is missing"
        );

        return res.status(500).json({
          message:
            "Authentication is temporarily unavailable",
        });
      }

      const token =
        jwt.sign(
          {
            id:
              client._id.toString(),

            role:
              "client",

            email:
              client.email,
          },
          jwtSecret,
          {
            expiresIn:
              process.env
                .JWT_EXPIRES_IN ||
              "7d",

            issuer:
              "gobuild-ghana",

            audience:
              "gobuild-client",
          }
        );

      return res.status(200).json({
        message:
          "Login successful",

        token,

        client: {
          _id:
            client._id,

          fullName:
            client.fullName,

          email:
            client.email,

          phone:
            client.phone,

          country:
            client.country,

          countryCode:
            client.countryCode,

          city:
            client.city,

          projectLocation:
            client.projectLocation,

          reasonForJoining:
            client.reasonForJoining,

          profilePhoto:
            client.profilePhoto,

          status:
            client.status,

          feePaid:
            client.feePaid,

          paymentStatus:
            client.paymentStatus,

          role:
            "client",
        },
      });
    } catch (error) {
      console.error(
        "Client login error:",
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