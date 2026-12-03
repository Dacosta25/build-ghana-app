const AuditLog = require("../models/AuditLog");

const blockedKeys = new Set([
  "password",
  "token",
  "authorization",
  "secret",
  "resetToken",
  "refreshToken",
]);

const sanitiseAuditValue = (value) => {
  if (value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(sanitiseAuditValue);
  }

  if (value instanceof Date) {
    return value;
  }

  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !blockedKeys.has(key))
        .map(([key, item]) => [key, sanitiseAuditValue(item)])
    );
  }

  return value;
};

const getRequestIp = (req) => {
  const forwarded = req.headers?.["x-forwarded-for"];

  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }

  return req.ip || req.socket?.remoteAddress || "";
};

const createAuditLog = async ({
  req,
  action,
  category,
  description,
  outcome = "Success",
  target,
  before = null,
  after = null,
  metadata = {},
}) => {
  try {
    console.log(
      "Attempting audit log:",
      action
    );

    const auditRecord =
      await AuditLog.create({
        action,
        category,
        description,
        outcome,

        actor: {
          id:
            req?.user?.id || null,

          role:
            req?.user?.role ||
            "system",

          name:
            req?.user?.fullName ||
            req?.user?.name ||
            "Admin",

          email:
            req?.user?.email || "",
        },

        target,

        before:
          sanitiseAuditValue(
            before
          ),

        after:
          sanitiseAuditValue(
            after
          ),

        metadata:
          sanitiseAuditValue(
            metadata
          ),

        request: {
          ipAddress:
            req
              ? getRequestIp(req)
              : "",

          method:
            req?.method || "",

          path:
            req?.originalUrl ||
            req?.path ||
            "",

          userAgent:
            req?.headers?.[
              "user-agent"
            ] || "",
        },
      });

    console.log(
      "Audit log created successfully:",
      auditRecord._id
    );

    return auditRecord;
  } catch (error) {
    console.error(
      "Audit log write failed:",
      error
    );

    return null;
  }
};

module.exports = {
  createAuditLog,
  sanitiseAuditValue,
};
