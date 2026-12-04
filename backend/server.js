require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const http = require("http");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const connectDB = require("./config/db");
const {
  securityHeaders,
  apiLimiter,
} = require("./middleware/securityMiddleware");

const authRoutes = require("./routes/AuthRoutes");
const adminAuthRoutes = require("./routes/AdminAuthRoutes");
const workerAuthRoutes = require("./routes/WorkerAuthRoutes");
const diasporaRoutes = require("./routes/DiasporaRoutes");
const workerRoutes = require("./routes/WorkerRoutes");
const projectRoutes = require("./routes/ProjectRoutes");
const auditRoutes = require("./routes/AuditRoutes");
const publicChatRoutes = require("./routes/PublicChatRoutes");
const passwordResetRoutes = require("./routes/passwordResetRoutes");
const registerPublicChatSocket = require("./sockets/PublicChatSocket");

const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT) || 5000;
const isProduction = process.env.NODE_ENV === "production";

const configuredFrontendOrigins = (
  process.env.FRONTEND_URL || "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const developmentOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

const allowedOrigins = [
  ...new Set([
    ...configuredFrontendOrigins,
    ...(isProduction ? [] : developmentOrigins),
  ]),
];

const isOriginAllowed = (origin) => {
  if (!origin) {
    return true;
  }

  return allowedOrigins.includes(origin.replace(/\/$/, ""));
};

const corsOriginHandler = (origin, callback) => {
  if (isOriginAllowed(origin)) {
    return callback(null, true);
  }

  const corsError = new Error("Origin is not permitted by CORS");
  corsError.status = 403;
  return callback(corsError);
};

const allowedHeaders = [
  "Content-Type",
  "Authorization",
  "x-visitor-id",
  "x-conversation-token",
];

const allowedMethods = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "OPTIONS",
];

const io = new Server(server, {
  cors: {
    origin: corsOriginHandler,
    methods: allowedMethods,
    allowedHeaders,
    credentials: false,
  },
  allowRequest: (request, callback) => {
    const origin = request.headers.origin;
    callback(null, isOriginAllowed(origin));
  },
  maxHttpBufferSize: 1e6,
  pingTimeout: 20000,
  pingInterval: 25000,
});

app.set("io", io);

if (isProduction) {
  app.set("trust proxy", 1);
}

app.disable("x-powered-by");

/* Security and CORS must run before body parsing and routes. */
app.use(securityHeaders);

app.use(
  cors({
    origin: corsOriginHandler,
    methods: allowedMethods,
    allowedHeaders,
    credentials: false,
    optionsSuccessStatus: 204,
  })
);

/*
 * Body parsers must be mounted before every route that reads req.body.
 * This fixes req.body being undefined in passwordResetRoutes.js.
 */
app.use(
  express.json({
    limit: "1mb",
    strict: true,
  })
);

app.use(
  express.urlencoded({
    extended: false,
    limit: "1mb",
    parameterLimit: 100,
  })
);

/* Apply the general API limiter after request-body parsing. */
app.use("/api", apiLimiter);

/*
 * Password recovery routes.
 * POST /api/password-reset/request
 * POST /api/password-reset/confirm
 */
app.use("/api/password-reset", passwordResetRoutes);

/* Serve validated uploaded files. */
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    fallthrough: false,
    index: false,
    dotfiles: "deny",
    maxAge: isProduction ? "1d" : 0,
  })
);

app.get("/health", (req, res) => {
  return res.status(200).json({
    status: "ok",
    service: "gobuild-ghana-api",
    timestamp: new Date().toISOString(),
  });
});

app.get("/ready", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    status: databaseConnected ? "ready" : "not-ready",
    database: databaseConnected ? "connected" : "disconnected",
  });
});

/* Authentication routes. */
app.use("/api/auth", authRoutes);
app.use("/api/admin/auth", adminAuthRoutes);
app.use("/api/worker/auth", workerAuthRoutes);

/* Application routes. */
app.use("/api/diaspora", diasporaRoutes);
app.use("/api/workers", workerRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/audit-logs", auditRoutes);
app.use("/api/public-chat", publicChatRoutes);

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "GoBuild Ghana API",
    status: "online",
    health: "/health",
    readiness: "/ready",
  });
});

/* Handle unmatched routes after all valid routes. */
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

/* Final Express error handler. */
app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error.message === "Origin is not permitted by CORS") {
    return res.status(403).json({
      success: false,
      message: "This origin is not permitted",
    });
  }

  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    "body" in error
  ) {
    return res.status(400).json({
      success: false,
      message: "The request contains invalid JSON",
    });
  }

  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "The uploaded file exceeds the permitted size",
    });
  }

  if (error.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      success: false,
      message: "An unexpected file was uploaded",
    });
  }

  const status = Number(error.status || error.statusCode) || 500;

  if (status >= 500) {
    console.error("Unhandled server error:", error);
  } else {
    console.warn("Server request error:", error.message);
  }

  return res.status(status).json({
    success: false,
    message:
      status >= 500
        ? "Internal server error"
        : error.message || "The request could not be completed",
  });
});

registerPublicChatSocket(io);

let isShuttingDown = false;

const startServer = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is missing from the environment variables");
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from the environment variables");
    }

    await connectDB();

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || "development"}`);
      console.log("Public live-chat socket ready");
      console.log(`Allowed frontend origins: ${allowedOrigins.join(", ")}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
};

const shutdown = (signal) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`${signal} received. Shutting down...`);

  io.close(() => {
    console.log("Socket.IO server closed");
  });

  server.close(async () => {
    console.log("HTTP server closed");

    try {
      await mongoose.disconnect();
      console.log("MongoDB connection closed");
      process.exit(0);
    } catch (error) {
      console.error("MongoDB shutdown error:", error);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error("Forced shutdown after timeout");
    process.exit(1);
  }, 10000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (error) => {
  console.error("Unhandled promise rejection:", error);
  shutdown("unhandledRejection");
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error);
  shutdown("uncaughtException");
});

startServer();