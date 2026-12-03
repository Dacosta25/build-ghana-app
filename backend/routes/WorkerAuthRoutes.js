const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const Worker = require(
  "../models/Worker"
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
 * WORKER: Sign in to the worker portal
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
       * Do not trim the password. Spaces may be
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

      if (
        password.length > 128
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * Password is excluded from normal queries by
       * the Worker schema, so authentication must
       * explicitly request the password hash.
       */
      const worker =
        await Worker.findOne({
          email,
        }).select(
          "+password"
        );

      /*
       * Return the same response for an unknown email,
       * missing password hash and incorrect password.
       */
      if (
        !worker ||
        !worker.password
      ) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      const validPassword =
        await bcrypt.compare(
          password,
          worker.password
        );

      if (!validPassword) {
        return res.status(401).json({
          message:
            INVALID_CREDENTIALS_MESSAGE,
        });
      }

      /*
       * Only approved worker accounts may enter the
       * worker portal.
       */
      if (
        worker.status !==
        "Approved"
      ) {
        return res.status(403).json({
          message:
            "Your account is not currently available for sign-in",

          status:
            worker.status,
        });
      }

      /*
       * Protect against unexpected role values in
       * legacy database records.
       */
      if (
        worker.role &&
        worker.role !== "worker"
      ) {
        return res.status(403).json({
          message:
            "Your account is not authorised for the worker portal",
        });
      }

      const jwtSecret =
        process.env.JWT_SECRET;

      if (!jwtSecret) {
        console.error(
          "Worker login configuration error: JWT_SECRET is missing"
        );

        return res.status(500).json({
          message:
            "Authentication is temporarily unavailable",
        });
      }

      /*
       * jsonwebtoken supports expiry durations such
       * as "7d". Issuer and audience are optional,
       * but must also be checked by jwt.verify() if
       * they are added here.
       */
      const token =
        jwt.sign(
          {
            id:
              worker._id.toString(),

            role:
              "worker",

            email:
              worker.email,
          },
          jwtSecret,
          {
            expiresIn:
              process.env
                .JWT_EXPIRES_IN ||
              "7d",
          }
        );

      return res.status(200).json({
        message:
          "Worker login successful",

        token,

        worker: {
          _id:
            worker._id,

          fullName:
            worker.fullName,

          email:
            worker.email,

          phone:
            worker.phone,

          altPhone:
            worker.altPhone,

          profilePhoto:
            worker.passportPhoto,

          profession:
            worker.profession,

          yearsOfExperience:
            worker.yearsOfExperience,

          region:
            worker.region,

          city:
            worker.city,

          bio:
            worker.bio,

          status:
            worker.status,

          feePaid:
            worker.feePaid,

          paymentStatus:
            worker.paymentStatus,

          role:
            "worker",
        },
      });
    } catch (error) {
      console.error(
        "Worker login error:",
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