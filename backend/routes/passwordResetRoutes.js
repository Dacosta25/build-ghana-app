const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");

const Diaspora = require("../models/Diaspora");
const Worker = require("../models/Worker");
const { sendEmail } = require("../services/emailService");

const router = express.Router();

const RESET_TOKEN_LIFETIME_MINUTES = 30;
const GENERIC_REQUEST_MESSAGE =
  "If an account exists for that email address, a password reset link has been sent.";

const passwordResetRequestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Too many password reset requests. Please wait before trying again.",
  },
});

const passwordResetConfirmLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message:
      "Too many password reset attempts. Please wait before trying again.",
  },
});

const normaliseEmail = (value) =>
  typeof value === "string"
    ? value.trim().toLowerCase()
    : "";

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

const normaliseAccountType = (value) => {
  const accountType = String(value || "")
    .trim()
    .toLowerCase();

  if (
    accountType === "client" ||
    accountType === "diaspora"
  ) {
    return "client";
  }

  if (accountType === "worker") {
    return "worker";
  }

  return "";
};

const getAccountConfiguration = (accountType) => {
  if (accountType === "client") {
    return {
      Model: Diaspora,
      accountLabel: "client",
      loginPath: "/login",
    };
  }

  if (accountType === "worker") {
    return {
      Model: Worker,
      accountLabel: "worker",
      loginPath: "/worker/login",
    };
  }

  return null;
};

const validatePassword = (password) => {
  if (typeof password !== "string") {
    return "Password is required.";
  }

  if (password.length < 12) {
    return "Password must contain at least 12 characters.";
  }

  if (password.length > 128) {
    return "Password cannot exceed 128 characters.";
  }

  if (!/[a-z]/.test(password)) {
    return "Password must contain a lowercase letter.";
  }

  if (!/[A-Z]/.test(password)) {
    return "Password must contain an uppercase letter.";
  }

  if (!/[0-9]/.test(password)) {
    return "Password must contain a number.";
  }

  if (!/[^A-Za-z0-9\s]/.test(password)) {
    return "Password must contain a symbol.";
  }

  return "";
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const getFrontendUrl = () => {
  const configuredUrl =
    process.env.FRONTEND_URL ||
    process.env.CLIENT_URL ||
    "http://localhost:5173";

  return configuredUrl.replace(/\/$/, "");
};

const createResetToken = () => {
  const rawToken = crypto.randomBytes(32).toString("hex");

  const hashedToken = crypto
    .createHash("sha256")
    .update(rawToken)
    .digest("hex");

  return {
    rawToken,
    hashedToken,
  };
};

const createResetEmail = ({
  fullName,
  accountLabel,
  resetUrl,
}) => ({
  subject: "Reset your GoBuild Ghana password",
  html: `
    <div style="max-width:620px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;line-height:1.6;color:#1f2937;">
      <h1 style="color:#15803d;font-size:26px;margin-bottom:16px;">Reset your password</h1>
      <p>Hello ${escapeHtml(fullName)},</p>
      <p>We received a request to reset the password for your GoBuild Ghana ${escapeHtml(accountLabel)} account.</p>
      <p style="margin:28px 0;">
        <a href="${escapeHtml(resetUrl)}" style="display:inline-block;border-radius:10px;background:#15803d;padding:13px 20px;color:#ffffff;font-weight:700;text-decoration:none;">
          Set a new password
        </a>
      </p>
      <p>This link expires in ${RESET_TOKEN_LIFETIME_MINUTES} minutes and can only be used once.</p>
      <p>If you did not request a password reset, you can ignore this email. Your password has not been changed.</p>
      <p style="margin-top:24px;">Regards,<br /><strong>GoBuild Ghana</strong></p>
    </div>
  `,
});

const createPasswordChangedEmail = ({
  fullName,
  accountLabel,
  loginUrl,
}) => ({
  subject: "Your GoBuild Ghana password was changed",
  html: `
    <div style="max-width:620px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;line-height:1.6;color:#1f2937;">
      <h1 style="color:#15803d;font-size:26px;margin-bottom:16px;">Password changed successfully</h1>
      <p>Hello ${escapeHtml(fullName)},</p>
      <p>The password for your GoBuild Ghana ${escapeHtml(accountLabel)} account has been changed successfully.</p>
      <p style="margin:28px 0;">
        <a href="${escapeHtml(loginUrl)}" style="display:inline-block;border-radius:10px;background:#15803d;padding:13px 20px;color:#ffffff;font-weight:700;text-decoration:none;">
          Sign in
        </a>
      </p>
      <p>If you did not make this change, contact GoBuild Ghana support immediately.</p>
      <p style="margin-top:24px;">Regards,<br /><strong>GoBuild Ghana</strong></p>
    </div>
  `,
});

const sendNotificationEmail = async ({
  to,
  subject,
  html,
  context,
}) => {
  try {
    const result = await sendEmail({
      to,
      subject,
      html,
    });

    console.log(`${context} email accepted:`, result);
    return result;
  } catch (error) {
    console.error(`${context} email failed:`, error);
    return {
      sent: false,
      error: error.message,
    };
  }
};

/*
 * PUBLIC: Request a password-reset email.
 *
 * Always returns the same response when the request is valid enough to
 * process. This avoids revealing whether a client or worker account exists.
 */
router.post(
  "/request",
  passwordResetRequestLimiter,
  async (req, res) => {
    const email = normaliseEmail(req.body.email);
    const accountType = normaliseAccountType(
      req.body.accountType
    );
    const configuration =
      getAccountConfiguration(accountType);

    if (!email || !isValidEmail(email)) {
      return res.status(200).json({
        success: true,
        message: GENERIC_REQUEST_MESSAGE,
      });
    }

    if (!configuration) {
      return res.status(400).json({
        success: false,
        message:
          "Select whether this is a client or worker account.",
      });
    }

    try {
      const account = await configuration.Model.findOne({
        email,
      })
        .select(
          "+passwordResetToken +passwordResetExpires"
        );

      if (!account) {
        return res.status(200).json({
          success: true,
          message: GENERIC_REQUEST_MESSAGE,
        });
      }

      const { rawToken, hashedToken } =
        createResetToken();

      account.passwordResetToken = hashedToken;
      account.passwordResetExpires = new Date(
        Date.now() +
          RESET_TOKEN_LIFETIME_MINUTES *
            60 *
            1000
      );

      await account.save({
        validateBeforeSave: false,
      });

      const frontendUrl = getFrontendUrl();
      const resetUrl =
        `${frontendUrl}/reset-password` +
        `?token=${encodeURIComponent(rawToken)}` +
        `&accountType=${encodeURIComponent(accountType)}`;

      const resetEmail = createResetEmail({
        fullName: account.fullName,
        accountLabel:
          configuration.accountLabel,
        resetUrl,
      });

      const emailResult =
        await sendNotificationEmail({
          to: account.email,
          subject: resetEmail.subject,
          html: resetEmail.html,
          context:
            `Password reset request for ${accountType} ${account.email}`,
        });

      if (!emailResult.sent) {
        account.passwordResetToken = null;
        account.passwordResetExpires = null;

        await account.save({
          validateBeforeSave: false,
        });
      }

      return res.status(200).json({
        success: true,
        message: GENERIC_REQUEST_MESSAGE,
      });
    } catch (error) {
      console.error(
        "Password reset request error:",
        error
      );

      /*
       * Keep the public response generic so the endpoint does not reveal
       * account existence or internal email failures.
       */
      return res.status(200).json({
        success: true,
        message: GENERIC_REQUEST_MESSAGE,
      });
    }
  }
);

/* PUBLIC: Confirm a token and set a new password. */
router.post(
  "/confirm",
  passwordResetConfirmLimiter,
  async (req, res) => {
    const token = String(
      req.body.token || ""
    ).trim();

    const accountType = normaliseAccountType(
      req.body.accountType
    );

    const password = req.body.password;
    const confirmPassword =
      req.body.confirmPassword;

    const configuration =
      getAccountConfiguration(accountType);

    if (!configuration) {
      return res.status(400).json({
        success: false,
        message:
          "Select whether this is a client or worker account.",
      });
    }

    if (!token) {
      return res.status(400).json({
        success: false,
        message:
          "The password reset link is invalid or incomplete.",
      });
    }

    const passwordError =
      validatePassword(password);

    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message:
          "Passwords do not match.",
      });
    }

    try {
      const hashedToken = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

      const account =
        await configuration.Model.findOne({
          passwordResetToken: hashedToken,
          passwordResetExpires: {
            $gt: new Date(),
          },
        }).select(
          "+password +passwordResetToken +passwordResetExpires"
        );

      if (!account) {
        return res.status(400).json({
          success: false,
          message:
            "This password reset link is invalid or has expired. Request a new link.",
        });
      }

      account.password = await bcrypt.hash(
        password,
        12
      );

      account.passwordChangedAt =
        new Date();

      account.passwordResetToken = null;
      account.passwordResetExpires = null;

      await account.save({
        validateBeforeSave: false,
      });

      const frontendUrl = getFrontendUrl();
      const loginUrl =
        `${frontendUrl}${configuration.loginPath}`;

      const changedEmail =
        createPasswordChangedEmail({
          fullName: account.fullName,
          accountLabel:
            configuration.accountLabel,
          loginUrl,
        });

      await sendNotificationEmail({
        to: account.email,
        subject: changedEmail.subject,
        html: changedEmail.html,
        context:
          `Password changed confirmation for ${accountType} ${account.email}`,
      });

      return res.status(200).json({
        success: true,
        message:
          "Your password has been reset successfully. You can now sign in with your new password.",
        accountType,
        loginPath:
          configuration.loginPath,
      });
    } catch (error) {
      console.error(
        "Password reset confirmation error:",
        error
      );

      return res.status(500).json({
        success: false,
        message:
          "Unable to reset the password. Please request a new password reset link.",
      });
    }
  }
);

module.exports = router;
