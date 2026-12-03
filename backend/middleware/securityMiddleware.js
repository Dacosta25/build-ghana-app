const helmet = require("helmet");

const {
  rateLimit,
} = require("express-rate-limit");

/*
 * Adds protective HTTP response headers.
 *
 * The cross-origin resource policy remains open
 * because uploaded profile images may be displayed
 * by the separately hosted frontend.
 */
const securityHeaders = helmet({
  crossOriginResourcePolicy: {
    policy: "cross-origin",
  },
});

/*
 * General API protection.
 *
 * This protects the application against excessive
 * request volume while allowing normal frontend,
 * dashboard and live-chat activity.
 */
const apiLimiter = rateLimit({
  windowMs:
    15 * 60 * 1000,

  limit:
    500,

  statusCode:
    429,

  standardHeaders:
    "draft-8",

  legacyHeaders:
    false,

  message: {
    message:
      "Too many requests. Please try again later.",
  },
});

/*
 * Protection for client, worker and administrator
 * login endpoints.
 *
 * Successful requests are removed from the counter,
 * so only failed sign-in attempts consume the limit.
 */
const loginLimiter = rateLimit({
  windowMs:
    15 * 60 * 1000,

  limit:
    10,

  statusCode:
    429,

  standardHeaders:
    "draft-8",

  legacyHeaders:
    false,

  skipSuccessfulRequests:
    true,

  message: {
    message:
      "Too many sign-in attempts. Please wait before trying again.",
  },
});

/*
 * Protection for public registration endpoints.
 *
 * Worker and diaspora forms include file uploads and
 * database operations, so registration requests use
 * a stricter hourly limit.
 */
const registrationLimiter = rateLimit({
  windowMs:
    60 * 60 * 1000,

  limit:
    10,

  statusCode:
    429,

  standardHeaders:
    "draft-8",

  legacyHeaders:
    false,

  message: {
    message:
      "Too many registration attempts. Please try again later.",
  },
});

/*
 * Protection for public live-chat conversation and
 * message endpoints.
 *
 * This should be applied only to public chat routes,
 * not globally to Socket.IO traffic.
 */
const publicChatLimiter = rateLimit({
  windowMs:
    5 * 60 * 1000,

  limit:
    60,

  statusCode:
    429,

  standardHeaders:
    "draft-8",

  legacyHeaders:
    false,

  message: {
    message:
      "Too many live-chat requests. Please wait before trying again.",
  },
});

module.exports = {
  securityHeaders,
  apiLimiter,
  loginLimiter,
  registrationLimiter,
  publicChatLimiter,
};