const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const Admin = require(
  "../models/Admin"
);

const Worker = require(
  "../models/Worker"
);

const Diaspora = require(
  "../models/Diaspora"
);

const ALLOWED_ROLES = [
  "admin",
  "worker",
  "client",
];

const AUTHORISED_ACCOUNT_STATUSES = [
  "Pending",
  "Approved",
];

const getBearerToken = (req) => {
  const authorisationHeader =
    req.headers.authorization;

  if (
    typeof authorisationHeader !==
    "string"
  ) {
    return "";
  }

  const [scheme, token] =
    authorisationHeader
      .trim()
      .split(/\s+/);

  if (
    scheme?.toLowerCase() !==
      "bearer" ||
    !token
  ) {
    return "";
  }

  return token;
};

const getAccountForToken = async ({
  id,
  role,
}) => {
  if (
    !mongoose.isValidObjectId(id)
  ) {
    return null;
  }

  if (role === "admin") {
    const admin =
      await Admin.findById(id)
        .select(
          [
            "_id",
            "fullName",
            "email",
            "role",
            "isActive",
          ].join(" ")
        )
        .lean();

    if (
      !admin ||
      admin.role !== "admin" ||
      admin.isActive === false
    ) {
      return null;
    }

    return {
      id: admin._id.toString(),
      _id: admin._id,
      fullName: admin.fullName,
      email: admin.email,
      role: "admin",
      isActive: admin.isActive,
      status: "Approved",
    };
  }

  if (role === "worker") {
    const worker =
      await Worker.findById(id)
        .select(
          [
            "_id",
            "fullName",
            "email",
            "role",
            "status",
            "paymentStatus",
            "feePaid",
            "registrationFee",
          ].join(" ")
        )
        .lean();

    if (
      !worker ||
      worker.role !== "worker" ||
      !AUTHORISED_ACCOUNT_STATUSES.includes(
        worker.status
      )
    ) {
      return null;
    }

    return {
      id: worker._id.toString(),
      _id: worker._id,
      fullName: worker.fullName,
      email: worker.email,
      role: "worker",
      status: worker.status,

      paymentStatus:
        worker.paymentStatus ||
        "Unpaid",

      feePaid:
        worker.feePaid === true,

      registrationFee:
        Number(
          worker.registrationFee
        ) || 100,
    };
  }

  if (role === "client") {
    const client =
      await Diaspora.findById(id)
        .select(
          [
            "_id",
            "fullName",
            "email",
            "role",
            "status",
            "paymentStatus",
            "feePaid",
            "registrationFee",
          ].join(" ")
        )
        .lean();

    if (
      !client ||
      (
        client.role &&
        client.role !== "client"
      ) ||
      !AUTHORISED_ACCOUNT_STATUSES.includes(
        client.status
      )
    ) {
      return null;
    }

    return {
      id: client._id.toString(),
      _id: client._id,
      fullName: client.fullName,
      email: client.email,
      role: "client",
      status: client.status,

      paymentStatus:
        client.paymentStatus ||
        "Unpaid",

      feePaid:
        client.feePaid === true,

      registrationFee:
        Number(
          client.registrationFee
        ) || 1000,
    };
  }

  return null;
};

/*
 * Verify the JWT and load the current account.
 *
 * Pending clients and workers are allowed through
 * authentication so they can view payment information
 * and account status.
 *
 * Approved-only routes must also use requireApproved.
 */
const protect = async (
  req,
  res,
  next
) => {
  try {
    const token =
      getBearerToken(req);

    if (!token) {
      return res.status(401).json({
        success: false,

        message:
          "Authentication is required",
      });
    }

    const jwtSecret =
      process.env.JWT_SECRET;

    if (!jwtSecret) {
      console.error(
        "Authentication configuration error: JWT_SECRET is missing"
      );

      return res.status(500).json({
        success: false,

        message:
          "Authentication is temporarily unavailable",
      });
    }

    const decoded = jwt.verify(
      token,
      jwtSecret,
      {
        algorithms: ["HS256"],
      }
    );

    const id =
      decoded.id ||
      decoded.userId ||
      decoded._id;

    const role = decoded.role;

    if (
      !id ||
      !ALLOWED_ROLES.includes(role)
    ) {
      return res.status(401).json({
        success: false,

        message:
          "Invalid authentication token",
      });
    }

    const account =
      await getAccountForToken({
        id,
        role,
      });

    if (!account) {
      return res.status(401).json({
        success: false,

        message:
          "This account is not currently authorised",
      });
    }

    req.user = account;

    req.auth = {
      token,

      issuedAt:
        decoded.iat || null,

      expiresAt:
        decoded.exp || null,
    };

    return next();
  } catch (error) {
    if (
      error.name ===
      "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,

        message:
          "Your session has expired. Please sign in again.",
      });
    }

    if (
      error.name ===
        "JsonWebTokenError" ||
      error.name ===
        "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,

        message:
          "Invalid authentication token",
      });
    }

    console.error(
      "Authentication middleware error:",
      error
    );

    return res.status(500).json({
      success: false,

      message:
        "Unable to verify authentication",
    });
  }
};

/*
 * Restrict a route to one or more account roles.
 *
 * Examples:
 * requireRole("admin")
 * requireRole("worker")
 * requireRole("admin", "client")
 */
const requireRole =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,

        message:
          "Authentication is required",
      });
    }

    const validRoles =
      allowedRoles
        .flat()
        .filter(
          (role) =>
            typeof role ===
              "string" &&
            ALLOWED_ROLES.includes(
              role
            )
        );

    if (
      validRoles.length === 0
    ) {
      console.error(
        "Role middleware configuration error: no valid roles supplied"
      );

      return res.status(500).json({
        success: false,

        message:
          "Authorisation is temporarily unavailable",
      });
    }

    if (
      !validRoles.includes(
        req.user.role
      )
    ) {
      return res.status(403).json({
        success: false,

        message:
          "You do not have permission to access this resource",
      });
    }

    return next();
  };

/*
 * Restrict client and worker routes to accounts
 * approved by an administrator.
 *
 * Do not use this middleware on payment instruction,
 * payment submission or account-status routes.
 */
const requireApproved = (
  req,
  res,
  next
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,

      message:
        "Authentication is required",
    });
  }

  if (
    req.user.role === "admin"
  ) {
    return next();
  }

  if (
    req.user.status !==
    "Approved"
  ) {
    return res.status(403).json({
      success: false,

      code:
        "ACCOUNT_APPROVAL_REQUIRED",

      accountStatus:
        req.user.status,

      paymentStatus:
        req.user.paymentStatus,

      feePaid:
        req.user.feePaid,

      registrationFee:
        req.user.registrationFee,

      message:
        "Your account is awaiting administrator approval",
    });
  }

  return next();
};

/*
 * Restrict a route until the registration payment
 * has been confirmed.
 *
 * Use only where confirmed payment is required.
 */
const requireRegistrationPayment = (
  req,
  res,
  next
) => {
  if (!req.user) {
    return res.status(401).json({
      success: false,

      message:
        "Authentication is required",
    });
  }

  if (
    req.user.role === "admin"
  ) {
    return next();
  }

  const paymentConfirmed =
    req.user.feePaid === true ||
    req.user.paymentStatus ===
      "Paid";

  if (!paymentConfirmed) {
    return res.status(403).json({
      success: false,

      code:
        "REGISTRATION_PAYMENT_REQUIRED",

      accountStatus:
        req.user.status,

      paymentStatus:
        req.user.paymentStatus,

      registrationFee:
        req.user.registrationFee,

      message:
        "Your registration payment has not yet been confirmed",
    });
  }

  return next();
};

module.exports = {
  protect,
  requireRole,
  requireApproved,
  requireRegistrationPayment,
};