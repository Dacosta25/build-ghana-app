const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const fs = require("fs/promises");
const path = require("path");
const { parsePhoneNumberFromString } = require("libphonenumber-js");

const Diaspora = require("../models/Diaspora");
const upload = require("../middleware/upload");
const { protect, requireRole } = require("../middleware/authMiddleware");
const { registrationLimiter } = require("../middleware/securityMiddleware");
const { sendEmail } = require("../services/emailService");

const router = express.Router();
const adminOnly = [protect, requireRole("admin")];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const CLIENT_REGISTRATION_FEE = 1000;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const ALLOWED_COUNTRIES = [
  ["United Kingdom", "GB"], ["United States", "US"], ["Canada", "CA"],
  ["Belgium", "BE"], ["Germany", "DE"], ["Netherlands", "NL"],
  ["France", "FR"], ["Ireland", "IE"], ["Italy", "IT"], ["Spain", "ES"],
  ["Norway", "NO"], ["Sweden", "SE"], ["Denmark", "DK"],
  ["Switzerland", "CH"], ["Ghana", "GH"], ["Nigeria", "NG"],
  ["South Africa", "ZA"], ["Australia", "AU"], ["New Zealand", "NZ"],
].map(([name, code]) => ({ name, code }));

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

const normaliseSpaces = (value) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

const normaliseEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

const validateFullName = (name) => {
  if (name.length < 2) return "Enter your full name";
  if (name.length > 100) return "Full name cannot exceed 100 characters";
  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(name)) {
    return "Full name contains unsupported characters";
  }
  return "";
};

const validatePassword = (password) => {
  if (typeof password !== "string") return "Password is required";
  if (password.length < 12) return "Password must contain at least 12 characters";
  if (password.length > 128) return "Password cannot exceed 128 characters";
  if (!/[a-z]/.test(password)) return "Password must contain a lowercase letter";
  if (!/[A-Z]/.test(password)) return "Password must contain an uppercase letter";
  if (!/[0-9]/.test(password)) return "Password must contain a number";
  if (!/[^A-Za-z0-9\s]/.test(password)) return "Password must contain a symbol";
  return "";
};

const parseAcceptedTerms = (value) => value === true || value === "true";

const removeUploadedFile = async (file) => {
  if (!file) return;

  const filePath =
    file.path || path.join(__dirname, "..", "uploads", file.filename);

  try {
    await fs.unlink(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error("Uploaded file cleanup error:", error);
    }
  }
};

const sendValidationError = async ({ req, res, message, status = 400 }) => {
  await removeUploadedFile(req.file);
  return res.status(status).json({ success: false, message });
};

const createClientToken = (client) => {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) throw new Error("JWT_SECRET is not configured");

  return jwt.sign(
    { id: client._id.toString(), role: "client" },
    jwtSecret,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};

const createSafeClient = (diaspora) => {
  const client =
    typeof diaspora.toObject === "function"
      ? diaspora.toObject()
      : { ...diaspora };

  delete client.password;

  return {
    _id: client._id,
    fullName: client.fullName,
    email: client.email,
    phone: client.phone,
    country: client.country,
    countryCode: client.countryCode,
    city: client.city,
    projectLocation: client.projectLocation,
    reasonForJoining: client.reasonForJoining,
    profilePhoto: client.profilePhoto || "",
    role: client.role || "client",
    status: client.status || "Pending",
    paymentStatus: client.paymentStatus || "Unpaid",
    feePaid: client.feePaid === true,
    registrationFee:
      Number(client.registrationFee) || CLIENT_REGISTRATION_FEE,
    acceptedTerms: client.acceptedTerms,
    acceptedTermsAt: client.acceptedTermsAt,
    approvedAt: client.approvedAt || null,
    rejectedAt: client.rejectedAt || null,
    feePaidAt: client.feePaidAt || null,
    createdAt: client.createdAt,
    updatedAt: client.updatedAt,
  };
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const emailLayout = ({ heading, colour, greeting, content }) => `
  <div style="max-width:620px;margin:0 auto;padding:24px;font-family:Arial,sans-serif;line-height:1.6;color:#1f2937;">
    <h1 style="color:${colour};font-size:26px;margin-bottom:16px;">${escapeHtml(heading)}</h1>
    <p>${escapeHtml(greeting)}</p>
    ${content}
    <p style="margin-top:24px;">Regards,<br /><strong>GoBuild Ghana</strong></p>
  </div>
`;

const sendNotificationEmail = async ({ to, subject, html, context }) => {
  if (!to) {
    console.warn(`${context}: no recipient email address`);
    return { sent: false, skipped: true };
  }

  try {
    const result = await sendEmail({ to, subject, html });
    console.log(`${context} email accepted:`, result);
    return result;
  } catch (error) {
    console.error(`${context} email failed:`, error);
    return { sent: false, error: error.message };
  }
};

const getAdminNotificationEmail = () =>
  normaliseEmail(process.env.ADMIN_NOTIFICATION_EMAIL);

const notifyClientRegistration = async (client) => {
  const adminEmail = getAdminNotificationEmail();
  const clientName = escapeHtml(client.fullName);

  const notifications = [
    sendNotificationEmail({
      to: client.email,
      subject: "GoBuild Ghana registration received",
      context: `Client registration confirmation for ${client.email}`,
      html: emailLayout({
        heading: "Registration received",
        colour: "#15803d",
        greeting: `Hello ${client.fullName},`,
        content: `
          <p>Your GoBuild Ghana client registration has been received.</p>
          <div style="margin:20px 0;padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
            <p><strong>Account status:</strong> Pending</p>
            <p><strong>Payment status:</strong> Unpaid</p>
            <p><strong>Registration fee:</strong> GHS ${CLIENT_REGISTRATION_FEE.toLocaleString()}</p>
            <p><strong>Payment reference:</strong> ${escapeHtml(client._id)}</p>
          </div>
          <p>Sign in to the client portal to view the official bank and Mobile Money payment details. Project access will become available after administrator approval.</p>
        `,
      }),
    }),
  ];

  if (adminEmail) {
    notifications.push(
      sendNotificationEmail({
        to: adminEmail,
        subject: `New diaspora client registration: ${client.fullName}`,
        context: `Admin alert for client registration ${client.email}`,
        html: emailLayout({
          heading: "New diaspora client registration",
          colour: "#2563eb",
          greeting: "Hello Administrator,",
          content: `
            <p>A new diaspora client has registered and requires review.</p>
            <div style="margin:20px 0;padding:16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
              <p><strong>Name:</strong> ${clientName}</p>
              <p><strong>Email:</strong> ${escapeHtml(client.email)}</p>
              <p><strong>Phone:</strong> ${escapeHtml(client.phone)}</p>
              <p><strong>Country:</strong> ${escapeHtml(client.country)}</p>
              <p><strong>City:</strong> ${escapeHtml(client.city)}</p>
              <p><strong>Project region:</strong> ${escapeHtml(client.projectLocation)}</p>
              <p><strong>Project purpose:</strong> ${escapeHtml(client.reasonForJoining)}</p>
              <p><strong>Registration fee:</strong> GHS ${CLIENT_REGISTRATION_FEE.toLocaleString()}</p>
            </div>
          `,
        }),
      })
    );
  }

  return Promise.allSettled(notifications);
};

const notifyClientStatus = async ({ client, type }) => {
  const templates = {
    approved: {
      subject: "Your GoBuild Ghana registration has been approved",
      heading: "Registration approved",
      colour: "#15803d",
      content: `
        <p>Your GoBuild Ghana client account has been approved.</p>
        <p>You can now sign in to the client portal and access approved client services.</p>
      `,
    },
    rejected: {
      subject: "Update on your GoBuild Ghana registration",
      heading: "Registration update",
      colour: "#dc2626",
      content: `
        <p>Your GoBuild Ghana client registration was not approved.</p>
        <p>Please contact the GoBuild Ghana administration team if you need clarification or want to correct your registration details.</p>
      `,
    },
    paid: {
      subject: "GoBuild Ghana registration payment confirmed",
      heading: "Payment confirmed",
      colour: "#15803d",
      content: `
        <p>Your client registration payment has been confirmed.</p>
        <div style="margin:20px 0;padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
          <p><strong>Amount:</strong> GHS ${CLIENT_REGISTRATION_FEE.toLocaleString()}</p>
          <p><strong>Payment status:</strong> Paid</p>
          <p><strong>Account status:</strong> ${escapeHtml(client.status)}</p>
        </div>
      `,
    },
  };

  const template = templates[type];
  if (!template) return null;

  return sendNotificationEmail({
    to: client.email,
    subject: template.subject,
    context: `Client ${type} notification for ${client.email}`,
    html: emailLayout({
      heading: template.heading,
      colour: template.colour,
      greeting: `Hello ${client.fullName},`,
      content: template.content,
    }),
  });
};

/* PUBLIC: Diaspora client registration */
router.post(
  "/register",
  registrationLimiter,
  upload.single("profilePhoto"),
  async (req, res) => {
    let registrationCreated = false;

    try {
      const cleanFullName = normaliseSpaces(req.body.fullName);
      const cleanEmail = normaliseEmail(req.body.email);
      const cleanPhone = normaliseSpaces(req.body.phone);
      const cleanCountry = normaliseSpaces(req.body.country);
      const cleanCountryCode = normaliseSpaces(req.body.countryCode).toUpperCase();
      const cleanCity = normaliseSpaces(req.body.city);
      const cleanProjectLocation = normaliseSpaces(req.body.projectLocation);
      const cleanReasonForJoining = normaliseSpaces(req.body.reasonForJoining);
      const password = req.body.password;
      const acceptedTerms = parseAcceptedTerms(req.body.acceptedTerms);

      const fullNameError = validateFullName(cleanFullName);
      if (fullNameError) {
        return sendValidationError({ req, res, message: fullNameError });
      }

      if (!cleanEmail) {
        return sendValidationError({ req, res, message: "Email address is required" });
      }
      if (cleanEmail.length > 150) {
        return sendValidationError({
          req,
          res,
          message: "Email address cannot exceed 150 characters",
        });
      }
      if (!isValidEmail(cleanEmail)) {
        return sendValidationError({ req, res, message: "Enter a valid email address" });
      }

      const selectedCountry = ALLOWED_COUNTRIES.find(
        (country) => country.code === cleanCountryCode
      );

      if (!selectedCountry) {
        return sendValidationError({
          req,
          res,
          message: "Select a valid country of residence",
        });
      }
      if (cleanCountry !== selectedCountry.name) {
        return sendValidationError({
          req,
          res,
          message: "Country name does not match the selected country code",
        });
      }
      if (!cleanPhone) {
        return sendValidationError({ req, res, message: "Phone number is required" });
      }

      let parsedPhone;
      try {
        parsedPhone = parsePhoneNumberFromString(cleanPhone, cleanCountryCode);
      } catch {
        parsedPhone = null;
      }

      if (!parsedPhone || !parsedPhone.isValid()) {
        return sendValidationError({
          req,
          res,
          message: "Enter a valid telephone number for the selected country",
        });
      }
      if (parsedPhone.country && parsedPhone.country !== cleanCountryCode) {
        return sendValidationError({
          req,
          res,
          message: "The telephone number does not match the selected country",
        });
      }

      const normalisedPhone = parsedPhone.number;

      if (!cleanCity) {
        return sendValidationError({ req, res, message: "City is required" });
      }
      if (cleanCity.length > 100) {
        return sendValidationError({
          req,
          res,
          message: "City cannot exceed 100 characters",
        });
      }
      if (!GHANA_REGIONS.includes(cleanProjectLocation)) {
        return sendValidationError({
          req,
          res,
          message: "Select a valid project region in Ghana",
        });
      }
      if (!PROJECT_TYPES.includes(cleanReasonForJoining)) {
        return sendValidationError({
          req,
          res,
          message: "Select a valid project purpose",
        });
      }

      const passwordError = validatePassword(password);
      if (passwordError) {
        return sendValidationError({ req, res, message: passwordError });
      }
      if (!acceptedTerms) {
        return sendValidationError({
          req,
          res,
          message: "You must accept the Terms and Conditions and Privacy Policy",
        });
      }

      if (req.file) {
        if (!ALLOWED_IMAGE_TYPES.includes(req.file.mimetype)) {
          return sendValidationError({
            req,
            res,
            message: "Profile photo must be a JPG, PNG or WebP image",
          });
        }
        if (Number(req.file.size) > MAX_IMAGE_SIZE) {
          return sendValidationError({
            req,
            res,
            message: "Profile photo cannot exceed 5 MB",
          });
        }
      }

      const existingAccount = await Diaspora.findOne({
        $or: [{ email: cleanEmail }, { phone: normalisedPhone }],
      })
        .select("email phone")
        .lean();

      if (existingAccount) {
        const duplicateMessage =
          existingAccount.email === cleanEmail
            ? "An account with this email already exists"
            : "An account with this phone number already exists";

        return sendValidationError({
          req,
          res,
          status: 409,
          message: duplicateMessage,
        });
      }

      const hashedPassword = await bcrypt.hash(password, 12);

      const diaspora = await Diaspora.create({
        fullName: cleanFullName,
        email: cleanEmail,
        phone: normalisedPhone,
        country: selectedCountry.name,
        countryCode: selectedCountry.code,
        city: cleanCity,
        projectLocation: cleanProjectLocation,
        reasonForJoining: cleanReasonForJoining,
        password: hashedPassword,
        acceptedTerms: true,
        acceptedTermsAt: new Date(),
        profilePhoto: req.file?.filename || "",
        role: "client",
        status: "Pending",
        feePaid: false,
        registrationFee: CLIENT_REGISTRATION_FEE,
        paymentStatus: "Unpaid",
        approvedAt: null,
        rejectedAt: null,
        feePaidAt: null,
      });

      registrationCreated = true;

      let token;
      try {
        token = createClientToken(diaspora);
      } catch (tokenError) {
        console.error("Client token creation error:", tokenError);
        await Diaspora.findByIdAndDelete(diaspora._id);
        registrationCreated = false;
        await removeUploadedFile(req.file);

        return res.status(500).json({
          success: false,
          message: "Registration could not create a secure client session",
        });
      }

      const safeClient = createSafeClient(diaspora);
      await notifyClientRegistration(safeClient);

      return res.status(201).json({
        success: true,
        message:
          "Registration completed successfully. Complete the GHS 1,000 registration payment while your account awaits approval.",
        token,
        accessToken: token,
        clientId: diaspora._id,
        client: safeClient,
        accountStatus: diaspora.status,
        paymentStatus: diaspora.paymentStatus,
        registrationFee: diaspora.registrationFee,
        requiresApproval: true,
        requiresRegistrationPayment: true,
        redirectTo: "/client",
      });
    } catch (error) {
      console.error("Diaspora registration error:", error);

      if (!registrationCreated) {
        await removeUploadedFile(req.file);
      }

      if (error.code === 11000) {
        const duplicateField = Object.keys(error.keyPattern || {})[0];
        const message =
          duplicateField === "phone"
            ? "An account with this phone number already exists"
            : "An account with this email already exists";

        return res.status(409).json({ success: false, message });
      }

      if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "Profile photo cannot exceed 5 MB",
        });
      }

      if (error.name === "ValidationError") {
        const validationMessages = Object.values(error.errors).map(
          (validationError) => validationError.message
        );
        return res.status(400).json({
          success: false,
          message: validationMessages.join(", "),
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to complete registration",
      });
    }
  }
);

/* CLIENT: Get current account */
router.get("/me", protect, requireRole("client"), async (req, res) => {
  try {
    const client = await Diaspora.findById(req.user.id)
      .select("-password")
      .lean();

    if (!client) {
      return res.status(404).json({
        success: false,
        message: "Client account was not found",
      });
    }

    return res.status(200).json({
      success: true,
      client: createSafeClient(client),
    });
  } catch (error) {
    console.error("Get client account error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve client account",
    });
  }
});

/* ADMIN: Get all diaspora registrations */
router.get("/", ...adminOnly, async (req, res) => {
  try {
    const diaspora = await Diaspora.find()
      .select("-password")
      .sort({ createdAt: -1 });

    return res.status(200).json(diaspora);
  } catch (error) {
    console.error("Fetch diaspora registrations error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch registrations",
    });
  }
});

/* ADMIN: Approve diaspora registration */
router.put("/:id/approve", ...adminOnly, async (req, res) => {
  try {
    const diasporaId = req.params.id;

    if (!mongoose.isValidObjectId(diasporaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid diaspora registration ID",
      });
    }

    const diaspora = await Diaspora.findByIdAndUpdate(
      diasporaId,
      {
        $set: {
          status: "Approved",
          approvedAt: new Date(),
          rejectedAt: null,
        },
      },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!diaspora) {
      return res.status(404).json({
        success: false,
        message: "Diaspora registration not found",
      });
    }

    await notifyClientStatus({ client: diaspora, type: "approved" });

    return res.status(200).json({
      success: true,
      message: "Client registration approved successfully",
      client: createSafeClient(diaspora),
    });
  } catch (error) {
    console.error("Diaspora approval error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "The approval update is invalid",
      });
    }

    return res.status(500).json({ success: false, message: "Approval failed" });
  }
});

/* ADMIN: Reject diaspora registration */
router.put("/:id/reject", ...adminOnly, async (req, res) => {
  try {
    const diasporaId = req.params.id;

    if (!mongoose.isValidObjectId(diasporaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid diaspora registration ID",
      });
    }

    const diaspora = await Diaspora.findByIdAndUpdate(
      diasporaId,
      {
        $set: {
          status: "Rejected",
          rejectedAt: new Date(),
          approvedAt: null,
        },
      },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!diaspora) {
      return res.status(404).json({
        success: false,
        message: "Diaspora registration not found",
      });
    }

    await notifyClientStatus({ client: diaspora, type: "rejected" });

    return res.status(200).json({
      success: true,
      message: "Client registration rejected",
      client: createSafeClient(diaspora),
    });
  } catch (error) {
    console.error("Diaspora rejection error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "The rejection update is invalid",
      });
    }

    return res.status(500).json({ success: false, message: "Rejection failed" });
  }
});

/* ADMIN: Mark diaspora registration fee as paid */
router.put("/:id/pay", ...adminOnly, async (req, res) => {
  try {
    const diasporaId = req.params.id;

    if (!mongoose.isValidObjectId(diasporaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid diaspora registration ID",
      });
    }

    const diaspora = await Diaspora.findByIdAndUpdate(
      diasporaId,
      {
        $set: {
          feePaid: true,
          paymentStatus: "Paid",
          feePaidAt: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!diaspora) {
      return res.status(404).json({
        success: false,
        message: "Diaspora registration not found",
      });
    }

    await notifyClientStatus({ client: diaspora, type: "paid" });

    return res.status(200).json({
      success: true,
      message: "Client registration payment marked as paid",
      client: createSafeClient(diaspora),
    });
  } catch (error) {
    console.error("Diaspora payment update error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "The payment update is invalid",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Payment update failed",
    });
  }
});

module.exports = router;
