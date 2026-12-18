const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const multer = require("multer");
const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");
const { parsePhoneNumberFromString } = require("libphonenumber-js");

const Worker = require("../models/Worker");
const upload = require("../middleware/upload");
const { protect, requireRole } = require("../middleware/authMiddleware");
const { registrationLimiter } = require("../middleware/securityMiddleware");
const { sendEmail } = require("../services/emailService");

const router = express.Router();
const adminOnly = [protect, requireRole("admin")];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const WORKER_REGISTRATION_FEE = 100;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const UPLOAD_DIRECTORY = path.resolve(__dirname, "../uploads");

/*
 * Git does not retain empty directories. Create the upload directory when the
 * router module loads so Multer never receives a missing destination on Render.
 */
fsSync.mkdirSync(UPLOAD_DIRECTORY, { recursive: true });

const PROFESSIONS = [
  "Architect",
  "Carpenter",
  "Electrician",
  "Engineer",
  "General Contractor",
  "Mason",
  "Painter",
  "Plumber",
  "Tiler",
  "Welder",
  "Window Installer",
  "Interior Designer",
  "Gardener",
  "Landscaper",
  "Roofer",
  "Surveyor",
  "Other",
];

const GHANA_REGIONS = [
  "Ahafo",
  "Ashanti",
  "Bono",
  "Bono East",
  "Central",
  "Eastern",
  "Greater Accra",
  "North East",
  "Northern",
  "Oti",
  "Savannah",
  "Upper East",
  "Upper West",
  "Volta",
  "Western",
  "Western North",
];

const normaliseSpaces = (value) =>
  typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";

const normaliseEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

const normaliseGhanaCard = (value) =>
  typeof value === "string"
    ? value.toUpperCase().replace(/\s+/g, "").trim()
    : "";

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

const parseAcceptedTerms = (value) => value === true || value === "true";

const validatePersonName = (value, label) => {
  if (!value) return `${label} is required`;
  if (value.length < 2) return `${label} must contain at least 2 characters`;
  if (value.length > 100) return `${label} cannot exceed 100 characters`;

  if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(value)) {
    return `${label} contains unsupported characters`;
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

const validateGhanaPhone = (
  value,
  { required = true, label = "Phone number" } = {}
) => {
  const cleanValue = normaliseSpaces(value);

  if (!cleanValue) {
    return required
      ? { error: `${label} is required`, number: "" }
      : { error: "", number: "" };
  }

  try {
    const phone = parsePhoneNumberFromString(cleanValue, "GH");

    if (!phone?.isValid()) {
      return {
        error: `Enter a valid Ghanaian ${label.toLowerCase()}`,
        number: "",
      };
    }

    if (phone.country && phone.country !== "GH") {
      return { error: `${label} must be a Ghanaian number`, number: "" };
    }

    return { error: "", number: phone.number };
  } catch {
    return { error: `Enter a valid ${label.toLowerCase()}`, number: "" };
  }
};

const calculateAge = (dateValue) => {
  if (!dateValue) return null;

  const birthDate = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDifference = today.getMonth() - birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return age;
};

const getUploadedFiles = (req) =>
  Object.values(req.files || {}).flat().filter(Boolean);

const resolveUploadedFilePath = (file) => {
  if (!file) return "";

  if (file.path) {
    return path.isAbsolute(file.path)
      ? file.path
      : path.resolve(process.cwd(), file.path);
  }

  return file.filename ? path.resolve(UPLOAD_DIRECTORY, file.filename) : "";
};

const removeUploadedFiles = async (req) => {
  await Promise.all(
    getUploadedFiles(req).map(async (file) => {
      const filePath = resolveUploadedFilePath(file);
      if (!filePath) return;

      try {
        await fs.unlink(filePath);
      } catch (error) {
        if (error.code !== "ENOENT") {
          console.error("Worker upload cleanup error:", {
            filePath,
            fieldName: file.fieldname,
            error,
          });
        }
      }
    })
  );
};

const sendValidationError = async ({ req, res, message, status = 400 }) => {
  await removeUploadedFiles(req);
  return res.status(status).json({ success: false, message });
};

const validateUploadedFile = (file, label) => {
  if (!file) return `${label} is required`;

  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    return `${label} must be a JPG, PNG or WebP image`;
  }

  if (Number(file.size) > MAX_IMAGE_SIZE) {
    return `${label} cannot exceed 5 MB`;
  }

  return "";
};

const workerUpload = upload.fields([
  { name: "passportPhoto", maxCount: 1 },
  { name: "ghanaCardPhoto", maxCount: 1 },
]);

const handleWorkerUploads = (req, res, next) => {
  workerUpload(req, res, (error) => {
    if (!error) return next();

    console.error("Worker multipart upload error:", error);

    if (error instanceof multer.MulterError) {
      const messages = {
        LIMIT_FILE_SIZE: "Uploaded images cannot exceed 5 MB each",
        LIMIT_FILE_COUNT: "Only two worker images can be uploaded",
        LIMIT_FIELD_COUNT: "Too many registration fields were submitted",
        LIMIT_PART_COUNT: "Too many multipart form parts were submitted",
        LIMIT_UNEXPECTED_FILE: "An unexpected worker document was uploaded",
      };

      return res.status(400).json({
        success: false,
        message: messages[error.code] || error.message || "Unable to process the uploaded images",
      });
    }

    return res.status(Number(error.status) || 400).json({
      success: false,
      message: error.message || "Unable to process the uploaded images",
    });
  });
};

const createWorkerToken = (worker) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  return jwt.sign(
    { id: worker._id.toString(), role: "worker" },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};

const createSafeWorker = (worker) => {
  const source =
    typeof worker.toObject === "function" ? worker.toObject() : { ...worker };

  delete source.password;

  return {
    _id: source._id,
    fullName: source.fullName,
    email: source.email,
    phone: source.phone,
    altPhone: source.altPhone || "",
    dateOfBirth: source.dateOfBirth,
    ghanaCardNumber: source.ghanaCardNumber,
    profession: source.profession,
    yearsOfExperience: source.yearsOfExperience,
    region: source.region,
    city: source.city,
    address: source.address,
    bio: source.bio,
    refereeOneName: source.refereeOneName,
    refereeOnePhone: source.refereeOnePhone,
    refereeTwoName: source.refereeTwoName,
    refereeTwoPhone: source.refereeTwoPhone,
    passportPhoto: source.passportPhoto,
    ghanaCardPhoto: source.ghanaCardPhoto,
    role: source.role || "worker",
    status: source.status || "Pending",
    feePaid: source.feePaid === true,
    paymentStatus: source.paymentStatus || "Unpaid",
    registrationFee: Number(source.registrationFee) || WORKER_REGISTRATION_FEE,
    acceptedTerms: source.acceptedTerms,
    acceptedTermsAt: source.acceptedTermsAt,
    approvedAt: source.approvedAt || null,
    rejectedAt: source.rejectedAt || null,
    feePaidAt: source.feePaidAt || null,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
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

const notifyWorkerRegistration = async (worker) => {
  const adminEmail = normaliseEmail(process.env.ADMIN_NOTIFICATION_EMAIL);
  const notifications = [
    sendNotificationEmail({
      to: worker.email,
      subject: "GoBuild Ghana worker registration received",
      context: `Worker registration confirmation for ${worker.email}`,
      html: emailLayout({
        heading: "Worker registration received",
        colour: "#15803d",
        greeting: `Hello ${worker.fullName},`,
        content: `
          <p>Your GoBuild Ghana worker registration has been received.</p>
          <div style="margin:20px 0;padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
            <p><strong>Profession:</strong> ${escapeHtml(worker.profession)}</p>
            <p><strong>Region:</strong> ${escapeHtml(worker.region)}</p>
            <p><strong>Account status:</strong> Pending</p>
            <p><strong>Payment status:</strong> Unpaid</p>
            <p><strong>Verification fee:</strong> GHS ${WORKER_REGISTRATION_FEE.toLocaleString()}</p>
            <p><strong>Payment reference:</strong> ${escapeHtml(worker._id)}</p>
          </div>
          <p>Sign in to the worker portal to view the bank and Mobile Money payment details. Project assignments become available after approval.</p>
        `,
      }),
    }),
  ];

  if (adminEmail) {
    notifications.push(
      sendNotificationEmail({
        to: adminEmail,
        subject: `New worker registration: ${worker.fullName}`,
        context: `Admin alert for worker registration ${worker.email}`,
        html: emailLayout({
          heading: "New worker registration",
          colour: "#2563eb",
          greeting: "Hello Administrator,",
          content: `
            <p>A new worker has registered and requires review.</p>
            <div style="margin:20px 0;padding:16px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;">
              <p><strong>Name:</strong> ${escapeHtml(worker.fullName)}</p>
              <p><strong>Email:</strong> ${escapeHtml(worker.email)}</p>
              <p><strong>Phone:</strong> ${escapeHtml(worker.phone)}</p>
              <p><strong>Profession:</strong> ${escapeHtml(worker.profession)}</p>
              <p><strong>Experience:</strong> ${escapeHtml(worker.yearsOfExperience)} year(s)</p>
              <p><strong>Region:</strong> ${escapeHtml(worker.region)}</p>
              <p><strong>City:</strong> ${escapeHtml(worker.city)}</p>
              <p><strong>Ghana Card:</strong> ${escapeHtml(worker.ghanaCardNumber)}</p>
              <p><strong>Verification fee:</strong> GHS ${WORKER_REGISTRATION_FEE.toLocaleString()}</p>
            </div>
          `,
        }),
      })
    );
  }

  return Promise.allSettled(notifications);
};

const notifyWorkerStatus = async ({ worker, type }) => {
  const templates = {
    approved: {
      subject: "Your GoBuild Ghana worker registration has been approved",
      heading: "Worker registration approved",
      colour: "#15803d",
      content: `
        <p>Your GoBuild Ghana worker account has been approved.</p>
        <p>You can now sign in to the worker portal and access approved services and project assignments.</p>
      `,
    },
    rejected: {
      subject: "Update on your GoBuild Ghana worker registration",
      heading: "Worker registration update",
      colour: "#dc2626",
      content: `
        <p>Your GoBuild Ghana worker registration was not approved.</p>
        <p>Please contact the administration team if you need clarification or want to correct your details.</p>
      `,
    },
    paid: {
      subject: "GoBuild Ghana worker verification payment confirmed",
      heading: "Payment confirmed",
      colour: "#15803d",
      content: `
        <p>Your worker verification payment has been confirmed.</p>
        <div style="margin:20px 0;padding:16px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;">
          <p><strong>Amount:</strong> GHS ${WORKER_REGISTRATION_FEE.toLocaleString()}</p>
          <p><strong>Payment status:</strong> Paid</p>
          <p><strong>Account status:</strong> ${escapeHtml(worker.status)}</p>
        </div>
      `,
    },
  };

  const template = templates[type];
  if (!template) return null;

  return sendNotificationEmail({
    to: worker.email,
    subject: template.subject,
    context: `Worker ${type} notification for ${worker.email}`,
    html: emailLayout({
      heading: template.heading,
      colour: template.colour,
      greeting: `Hello ${worker.fullName},`,
      content: template.content,
    }),
  });
};

router.post(
  "/register",
  registrationLimiter,
  handleWorkerUploads,
  async (req, res) => {
    let workerCreated = false;

    try {
      const cleanFullName = normaliseSpaces(req.body.fullName);
      const cleanEmail = normaliseEmail(req.body.email);
      const cleanGhanaCard = normaliseGhanaCard(req.body.ghanaCardNumber);
      const cleanProfession = normaliseSpaces(req.body.profession);
      const cleanRegion = normaliseSpaces(req.body.region);
      const cleanCity = normaliseSpaces(req.body.city);
      const cleanAddress = normaliseSpaces(req.body.address);
      const cleanBio = normaliseSpaces(req.body.bio);
      const cleanRefereeOneName = normaliseSpaces(req.body.refereeOneName);
      const cleanRefereeTwoName = normaliseSpaces(req.body.refereeTwoName);
      const dateOfBirth = normaliseSpaces(req.body.dateOfBirth);
      const password = req.body.password;
      const acceptedTerms = parseAcceptedTerms(req.body.acceptedTerms);

      const nameError = validatePersonName(cleanFullName, "Full legal name");
      if (nameError) return sendValidationError({ req, res, message: nameError });

      if (!cleanEmail || !isValidEmail(cleanEmail)) {
        return sendValidationError({ req, res, message: "Enter a valid email address" });
      }

      if (cleanEmail.length > 150) {
        return sendValidationError({ req, res, message: "Email address cannot exceed 150 characters" });
      }

      const primaryPhone = validateGhanaPhone(req.body.phone, {
        label: "Phone number",
      });
      if (primaryPhone.error) {
        return sendValidationError({ req, res, message: primaryPhone.error });
      }

      const alternativePhone = validateGhanaPhone(req.body.altPhone, {
        required: false,
        label: "Alternative phone number",
      });
      if (alternativePhone.error) {
        return sendValidationError({ req, res, message: alternativePhone.error });
      }

      if (alternativePhone.number && alternativePhone.number === primaryPhone.number) {
        return sendValidationError({
          req,
          res,
          message: "Alternative phone number must differ from the main phone number",
        });
      }

      const age = calculateAge(dateOfBirth);
      if (age === null || age > 100) {
        return sendValidationError({ req, res, message: "Enter a valid date of birth" });
      }
      if (age < 18) {
        return sendValidationError({ req, res, message: "Worker applicants must be at least 18 years old" });
      }

      if (!/^GHA-\d{9}-\d$/.test(cleanGhanaCard)) {
        return sendValidationError({
          req,
          res,
          message: "Enter the Ghana Card number in the format GHA-123456789-1",
        });
      }

      if (!PROFESSIONS.includes(cleanProfession)) {
        return sendValidationError({ req, res, message: "Select a valid profession" });
      }

      const yearsOfExperience = Number(req.body.yearsOfExperience);
      if (!Number.isInteger(yearsOfExperience) || yearsOfExperience < 0 || yearsOfExperience > 80) {
        return sendValidationError({
          req,
          res,
          message: "Years of experience must be a whole number between 0 and 80",
        });
      }

      if (!GHANA_REGIONS.includes(cleanRegion)) {
        return sendValidationError({ req, res, message: "Select a valid Ghana region" });
      }
      if (!cleanCity || cleanCity.length > 100) {
        return sendValidationError({ req, res, message: "Enter a valid city or district" });
      }
      if (cleanAddress.length < 5 || cleanAddress.length > 300) {
        return sendValidationError({ req, res, message: "Enter a complete residential address" });
      }
      if (cleanBio.length < 20 || cleanBio.length > 1000) {
        return sendValidationError({
          req,
          res,
          message: "Describe your experience and services using 20 to 1,000 characters",
        });
      }

      const refereeOneNameError = validatePersonName(cleanRefereeOneName, "First referee name");
      if (refereeOneNameError) {
        return sendValidationError({ req, res, message: refereeOneNameError });
      }

      const refereeTwoNameError = validatePersonName(cleanRefereeTwoName, "Second referee name");
      if (refereeTwoNameError) {
        return sendValidationError({ req, res, message: refereeTwoNameError });
      }

      const refereeOnePhone = validateGhanaPhone(req.body.refereeOnePhone, {
        label: "First referee phone number",
      });
      if (refereeOnePhone.error) {
        return sendValidationError({ req, res, message: refereeOnePhone.error });
      }

      const refereeTwoPhone = validateGhanaPhone(req.body.refereeTwoPhone, {
        label: "Second referee phone number",
      });
      if (refereeTwoPhone.error) {
        return sendValidationError({ req, res, message: refereeTwoPhone.error });
      }

      if (refereeOnePhone.number === refereeTwoPhone.number) {
        return sendValidationError({
          req,
          res,
          message: "The two referees must have different phone numbers",
        });
      }

      if ([refereeOnePhone.number, refereeTwoPhone.number].includes(primaryPhone.number)) {
        return sendValidationError({
          req,
          res,
          message: "A referee phone number cannot be the worker's phone number",
        });
      }

      if (
        alternativePhone.number &&
        [refereeOnePhone.number, refereeTwoPhone.number].includes(alternativePhone.number)
      ) {
        return sendValidationError({
          req,
          res,
          message: "A referee phone number cannot be the worker's alternative phone number",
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
          message: "You must consent to verification and accept the Terms and Conditions",
        });
      }

      const passportPhoto = req.files?.passportPhoto?.[0];
      const ghanaCardPhoto = req.files?.ghanaCardPhoto?.[0];

      const passportError = validateUploadedFile(passportPhoto, "Passport photograph");
      if (passportError) {
        return sendValidationError({ req, res, message: passportError });
      }

      const cardPhotoError = validateUploadedFile(ghanaCardPhoto, "Ghana Card photograph");
      if (cardPhotoError) {
        return sendValidationError({ req, res, message: cardPhotoError });
      }

      const existingWorker = await Worker.findOne({
        $or: [
          { email: cleanEmail },
          { phone: primaryPhone.number },
          { ghanaCardNumber: cleanGhanaCard },
        ],
      })
        .select("email phone ghanaCardNumber")
        .lean();

      if (existingWorker) {
        let message = "A worker account with these details already exists";
        if (existingWorker.email === cleanEmail) {
          message = "A worker account with this email already exists";
        } else if (existingWorker.phone === primaryPhone.number) {
          message = "A worker account with this phone number already exists";
        } else if (existingWorker.ghanaCardNumber === cleanGhanaCard) {
          message = "A worker account with this Ghana Card number already exists";
        }

        return sendValidationError({ req, res, status: 409, message });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const worker = await Worker.create({
        fullName: cleanFullName,
        email: cleanEmail,
        phone: primaryPhone.number,
        altPhone: alternativePhone.number,
        dateOfBirth: new Date(`${dateOfBirth}T00:00:00`),
        ghanaCardNumber: cleanGhanaCard,
        profession: cleanProfession,
        yearsOfExperience,
        region: cleanRegion,
        city: cleanCity,
        address: cleanAddress,
        bio: cleanBio,
        refereeOneName: cleanRefereeOneName,
        refereeOnePhone: refereeOnePhone.number,
        refereeTwoName: cleanRefereeTwoName,
        refereeTwoPhone: refereeTwoPhone.number,
        passportPhoto: passportPhoto.filename,
        ghanaCardPhoto: ghanaCardPhoto.filename,
        password: hashedPassword,
        acceptedTerms: true,
        acceptedTermsAt: new Date(),
        role: "worker",
        status: "Pending",
        feePaid: false,
        registrationFee: WORKER_REGISTRATION_FEE,
        paymentStatus: "Unpaid",
        approvedAt: null,
        rejectedAt: null,
        feePaidAt: null,
      });
      workerCreated = true;

      let token;
      try {
        token = createWorkerToken(worker);
      } catch (tokenError) {
        console.error("Worker token creation error:", tokenError);
        await Worker.findByIdAndDelete(worker._id);
        workerCreated = false;
        await removeUploadedFiles(req);

        return res.status(500).json({
          success: false,
          message: "Registration could not create a secure worker session",
        });
      }

      const safeWorker = createSafeWorker(worker);
      await notifyWorkerRegistration(safeWorker);

      return res.status(201).json({
        success: true,
        message:
          "Worker registration completed successfully. Complete the GHS 100 registration payment while your account awaits approval.",
        token,
        accessToken: token,
        workerToken: token,
        workerId: worker._id,
        worker: safeWorker,
        accountStatus: worker.status,
        paymentStatus: worker.paymentStatus,
        registrationFee: worker.registrationFee,
        requiresApproval: true,
        requiresRegistrationPayment: true,
        redirectTo: "/worker",
      });
    } catch (error) {
      console.error("Worker registration error:", error);

      if (!workerCreated) {
        await removeUploadedFiles(req);
      }

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "A worker account with these details already exists",
        });
      }

      if (error.name === "ValidationError") {
        return res.status(400).json({
          success: false,
          message: Object.values(error.errors)
            .map((item) => item.message)
            .join(", "),
        });
      }

      return res.status(500).json({
        success: false,
        message: "Unable to complete worker registration",
      });
    }
  }
);

router.get("/me", protect, requireRole("worker"), async (req, res) => {
  try {
    const worker = await Worker.findById(req.user.id).select("-password").lean();

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker account was not found",
      });
    }

    return res.status(200).json({ success: true, worker: createSafeWorker(worker) });
  } catch (error) {
    console.error("Get worker account error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to retrieve worker account",
    });
  }
});

router.get("/", ...adminOnly, async (req, res) => {
  try {
    const workers = await Worker.find().select("-password").sort({ createdAt: -1 });
    return res.status(200).json(workers);
  } catch (error) {
    console.error("Fetch workers error:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch workers" });
  }
});

router.put("/:id/approve", ...adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid worker registration ID",
      });
    }

    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      { $set: { status: "Approved", approvedAt: new Date(), rejectedAt: null } },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker registration not found",
      });
    }

    await notifyWorkerStatus({ worker, type: "approved" });

    return res.status(200).json({
      success: true,
      message: "Worker registration approved successfully",
      worker: createSafeWorker(worker),
    });
  } catch (error) {
    console.error("Worker approval error:", error);
    return res.status(500).json({ success: false, message: "Approval failed" });
  }
});

router.put("/:id/reject", ...adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid worker registration ID",
      });
    }

    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      { $set: { status: "Rejected", rejectedAt: new Date(), approvedAt: null } },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker registration not found",
      });
    }

    await notifyWorkerStatus({ worker, type: "rejected" });

    return res.status(200).json({
      success: true,
      message: "Worker registration rejected",
      worker: createSafeWorker(worker),
    });
  } catch (error) {
    console.error("Worker rejection error:", error);
    return res.status(500).json({ success: false, message: "Rejection failed" });
  }
});

router.put("/:id/pay", ...adminOnly, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid worker registration ID",
      });
    }

    const worker = await Worker.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          feePaid: true,
          paymentStatus: "Paid",
          feePaidAt: new Date(),
        },
      },
      { returnDocument: "after", runValidators: true }
    ).select("-password");

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker registration not found",
      });
    }

    await notifyWorkerStatus({ worker, type: "paid" });

    return res.status(200).json({
      success: true,
      message: "Worker registration payment marked as paid",
      worker: createSafeWorker(worker),
    });
  } catch (error) {
    console.error("Worker payment update error:", error);
    return res.status(500).json({ success: false, message: "Payment update failed" });
  }
});

module.exports = router;
