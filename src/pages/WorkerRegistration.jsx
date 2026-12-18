import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { parsePhoneNumberFromString } from "libphonenumber-js";

import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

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

const initialFormData = {
  fullName: "",
  email: "",
  phone: "",
  altPhone: "",
  dateOfBirth: "",
  ghanaCardNumber: "",
  profession: "",
  yearsOfExperience: "",
  region: "",
  city: "",
  address: "",
  bio: "",
  refereeOneName: "",
  refereeOnePhone: "",
  refereeTwoName: "",
  refereeTwoPhone: "",
  passportPhoto: null,
  ghanaCardPhoto: null,
  password: "",
  confirmPassword: "",
  acceptedTerms: false,
};

const normaliseSpaces = (value) =>
  String(value || "")
    .replace(/\s+/g, " ")
    .trim();

const normaliseGhanaCard = (value) =>
  String(value || "")
    .toUpperCase()
    .replace(/\s+/g, "")
    .trim();

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

const validatePersonName = (value, label) => {
  const cleanValue = normaliseSpaces(value);

  if (cleanValue.length < 2) {
    return `${label} is required.`;
  }

  if (cleanValue.length > 100) {
    return `${label} cannot exceed 100 characters.`;
  }

  if (
    !/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(
      cleanValue
    )
  ) {
    return `${label} contains unsupported characters.`;
  }

  return "";
};

const validatePassword = (password) => {
  if (
    typeof password !== "string" ||
    password.length < 12
  ) {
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

const validateGhanaPhone = (
  value,
  {
    required = true,
    label = "Phone number",
  } = {}
) => {
  const cleanValue = String(value || "").trim();

  if (!cleanValue) {
    return required
      ? {
          error: `${label} is required.`,
          number: "",
        }
      : {
          error: "",
          number: "",
        };
  }

  try {
    const phoneNumber =
      parsePhoneNumberFromString(
        cleanValue,
        "GH"
      );

    if (!phoneNumber?.isValid()) {
      return {
        error: `Enter a valid Ghanaian ${label.toLowerCase()}.`,
        number: "",
      };
    }

    if (
      phoneNumber.country &&
      phoneNumber.country !== "GH"
    ) {
      return {
        error: `${label} must be a Ghanaian number.`,
        number: "",
      };
    }

    return {
      error: "",
      number: phoneNumber.number,
    };
  } catch {
    return {
      error: `Enter a valid ${label.toLowerCase()}.`,
      number: "",
    };
  }
};

const calculateAge = (dateValue) => {
  if (!dateValue) {
    return null;
  }

  const birthDate = new Date(
    `${dateValue}T00:00:00`
  );

  if (Number.isNaN(birthDate.getTime())) {
    return null;
  }

  const today = new Date();
  let age =
    today.getFullYear() -
    birthDate.getFullYear();

  const monthDifference =
    today.getMonth() -
    birthDate.getMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 &&
      today.getDate() < birthDate.getDate())
  ) {
    age -= 1;
  }

  return age;
};

const getMaximumDateOfBirth = () => {
  const date = new Date();
  date.setFullYear(date.getFullYear() - 18);
  return date.toISOString().split("T")[0];
};

const calculatePasswordStrength = (password) => {
  if (!password) {
    return {
      score: 0,
      label: "",
      colour: "bg-slate-200",
    };
  }

  let score = 0;

  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;

  if (
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password)
  ) {
    score += 1;
  }

  if (
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password)
  ) {
    score += 1;
  }

  const levels = [
    {
      label: "Very weak",
      colour: "bg-red-500",
    },
    {
      label: "Weak",
      colour: "bg-orange-500",
    },
    {
      label: "Good",
      colour: "bg-yellow-500",
    },
    {
      label: "Strong",
      colour: "bg-green-500",
    },
    {
      label: "Very strong",
      colour: "bg-emerald-600",
    },
  ];

  return {
    score,
    ...levels[score],
  };
};

const clearPreviousSessions = () => {
  [
    "token",
    "clientId",
    "client",
    "workerToken",
    "workerId",
    "worker",
    "adminToken",
    "admin",
  ].forEach((key) => {
    localStorage.removeItem(key);
  });
};

export default function WorkerRegistration() {
  const navigate = useNavigate();
  const formRef = useRef(null);
  const messageRef = useRef(null);

  const [formData, setFormData] =
    useState(initialFormData);
  const [showPassword, setShowPassword] =
    useState(false);
  const [loading, setLoading] =
    useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] =
    useState({});

  const passwordStrength = useMemo(
    () =>
      calculatePasswordStrength(
        formData.password
      ),
    [formData.password]
  );

  const maximumDateOfBirth = useMemo(
    getMaximumDateOfBirth,
    []
  );

  const inputClass = (fieldName) =>
    `w-full rounded-lg border p-3 outline-none transition disabled:cursor-not-allowed disabled:bg-gray-100 ${
      fieldErrors[fieldName]
        ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-2 focus:ring-red-100"
        : "border-gray-300 focus:border-green-600 focus:ring-2 focus:ring-green-100"
    }`;

  const scrollToMessage = () => {
    window.setTimeout(() => {
      messageRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 0);
  };

  const clearFieldError = (fieldName) => {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const updatedErrors = {
        ...current,
      };

      delete updatedErrors[fieldName];
      return updatedErrors;
    });
  };

  const showError = (
    message,
    fieldName = ""
  ) => {
    setError(message);

    if (fieldName) {
      setFieldErrors((current) => ({
        ...current,
        [fieldName]: message,
      }));
    }

    scrollToMessage();
  };

  const validateFile = (file, label) => {
    if (!file) {
      return `${label} is required.`;
    }

    if (
      !ALLOWED_IMAGE_TYPES.includes(file.type)
    ) {
      return `${label} must be a JPG, PNG or WebP image.`;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return `${label} cannot exceed 5 MB.`;
    }

    return "";
  };

  const handleChange = (event) => {
    const {
      name,
      value,
      type,
      checked,
      files,
    } = event.target;

    setError("");
    clearFieldError(name);

    if (type === "file") {
      const file = files?.[0] || null;

      if (!file) {
        setFormData((current) => ({
          ...current,
          [name]: null,
        }));
        return;
      }

      const fileLabel =
        name === "passportPhoto"
          ? "Passport photograph"
          : "Ghana Card photograph";

      const fileError = validateFile(
        file,
        fileLabel
      );

      if (fileError) {
        event.target.value = "";

        setFormData((current) => ({
          ...current,
          [name]: null,
        }));

        showError(fileError, name);
        return;
      }

      setFormData((current) => ({
        ...current,
        [name]: file,
      }));
      return;
    }

    if (name === "ghanaCardNumber") {
      setFormData((current) => ({
        ...current,
        ghanaCardNumber: value.toUpperCase(),
      }));
      return;
    }

    setFormData((current) => ({
      ...current,
      [name]:
        type === "checkbox" ? checked : value,
    }));
  };

  const validateForm = () => {
    const errors = {};

    const cleanFullName = normaliseSpaces(
      formData.fullName
    );
    const cleanEmail = formData.email
      .trim()
      .toLowerCase();
    const cleanGhanaCard =
      normaliseGhanaCard(
        formData.ghanaCardNumber
      );
    const cleanCity = normaliseSpaces(
      formData.city
    );
    const cleanAddress = normaliseSpaces(
      formData.address
    );
    const cleanBio = normaliseSpaces(
      formData.bio
    );
    const cleanRefereeOneName =
      normaliseSpaces(
        formData.refereeOneName
      );
    const cleanRefereeTwoName =
      normaliseSpaces(
        formData.refereeTwoName
      );

    const fullNameError = validatePersonName(
      cleanFullName,
      "Full legal name"
    );

    if (fullNameError) {
      errors.fullName = fullNameError;
    }

    if (!cleanEmail) {
      errors.email =
        "Email address is required.";
    } else if (cleanEmail.length > 150) {
      errors.email =
        "Email address cannot exceed 150 characters.";
    } else if (!isValidEmail(cleanEmail)) {
      errors.email =
        "Enter a valid email address.";
    }

    const primaryPhone = validateGhanaPhone(
      formData.phone,
      {
        label: "Phone number",
      }
    );

    if (primaryPhone.error) {
      errors.phone = primaryPhone.error;
    }

    const alternativePhone =
      validateGhanaPhone(formData.altPhone, {
        required: false,
        label: "Alternative phone number",
      });

    if (alternativePhone.error) {
      errors.altPhone = alternativePhone.error;
    }

    if (
      primaryPhone.number &&
      alternativePhone.number &&
      primaryPhone.number ===
        alternativePhone.number
    ) {
      errors.altPhone =
        "Alternative phone number must differ from the main phone number.";
    }

    if (!formData.dateOfBirth) {
      errors.dateOfBirth =
        "Date of birth is required.";
    } else {
      const age = calculateAge(
        formData.dateOfBirth
      );

      if (age === null) {
        errors.dateOfBirth =
          "Enter a valid date of birth.";
      } else if (age < 18) {
        errors.dateOfBirth =
          "Worker applicants must be at least 18 years old.";
      } else if (age > 100) {
        errors.dateOfBirth =
          "Enter a valid date of birth.";
      }
    }

    if (!cleanGhanaCard) {
      errors.ghanaCardNumber =
        "Ghana Card number is required.";
    } else if (
      !/^GHA-\d{9}-\d$/.test(cleanGhanaCard)
    ) {
      errors.ghanaCardNumber =
        "Enter the Ghana Card number in the format GHA-123456789-1.";
    }

    if (
      !PROFESSIONS.includes(
        formData.profession
      )
    ) {
      errors.profession =
        "Select a valid profession.";
    }

    const experience = Number(
      formData.yearsOfExperience
    );

    if (formData.yearsOfExperience === "") {
      errors.yearsOfExperience =
        "Years of experience is required.";
    } else if (
      !Number.isInteger(experience) ||
      experience < 0 ||
      experience > 80
    ) {
      errors.yearsOfExperience =
        "Years of experience must be a whole number between 0 and 80.";
    }

    if (!GHANA_REGIONS.includes(formData.region)) {
      errors.region =
        "Select a valid Ghana region.";
    }

    if (!cleanCity) {
      errors.city =
        "City or district is required.";
    } else if (cleanCity.length > 100) {
      errors.city =
        "City or district cannot exceed 100 characters.";
    }

    if (cleanAddress.length < 5) {
      errors.address =
        "Enter a complete residential address.";
    } else if (cleanAddress.length > 300) {
      errors.address =
        "Residential address cannot exceed 300 characters.";
    }

    if (cleanBio.length < 20) {
      errors.bio =
        "Describe your experience and services using at least 20 characters.";
    } else if (cleanBio.length > 1000) {
      errors.bio =
        "Professional description cannot exceed 1,000 characters.";
    }

    const refereeOneNameError =
      validatePersonName(
        cleanRefereeOneName,
        "First referee name"
      );

    if (refereeOneNameError) {
      errors.refereeOneName =
        refereeOneNameError;
    }

    const refereeOnePhone =
      validateGhanaPhone(
        formData.refereeOnePhone,
        {
          label:
            "First referee phone number",
        }
      );

    if (refereeOnePhone.error) {
      errors.refereeOnePhone =
        refereeOnePhone.error;
    }

    const refereeTwoNameError =
      validatePersonName(
        cleanRefereeTwoName,
        "Second referee name"
      );

    if (refereeTwoNameError) {
      errors.refereeTwoName =
        refereeTwoNameError;
    }

    const refereeTwoPhone =
      validateGhanaPhone(
        formData.refereeTwoPhone,
        {
          label:
            "Second referee phone number",
        }
      );

    if (refereeTwoPhone.error) {
      errors.refereeTwoPhone =
        refereeTwoPhone.error;
    }

    if (
      refereeOnePhone.number &&
      refereeTwoPhone.number &&
      refereeOnePhone.number ===
        refereeTwoPhone.number
    ) {
      errors.refereeTwoPhone =
        "The two referees must have different phone numbers.";
    }

    if (
      primaryPhone.number &&
      refereeOnePhone.number ===
        primaryPhone.number
    ) {
      errors.refereeOnePhone =
        "A referee phone number cannot be the worker's phone number.";
    }

    if (
      primaryPhone.number &&
      refereeTwoPhone.number ===
        primaryPhone.number
    ) {
      errors.refereeTwoPhone =
        "A referee phone number cannot be the worker's phone number.";
    }

    const passportError = validateFile(
      formData.passportPhoto,
      "Passport photograph"
    );

    if (passportError) {
      errors.passportPhoto = passportError;
    }

    const ghanaCardPhotoError = validateFile(
      formData.ghanaCardPhoto,
      "Ghana Card photograph"
    );

    if (ghanaCardPhotoError) {
      errors.ghanaCardPhoto =
        ghanaCardPhotoError;
    }

    const passwordError = validatePassword(
      formData.password
    );

    if (passwordError) {
      errors.password = passwordError;
    }

    if (!formData.confirmPassword) {
      errors.confirmPassword =
        "Confirm your password.";
    } else if (
      formData.password !==
      formData.confirmPassword
    ) {
      errors.confirmPassword =
        "Passwords do not match.";
    }

    if (!formData.acceptedTerms) {
      errors.acceptedTerms =
        "You must consent to verification and accept the Terms and Conditions.";
    }

    return {
      errors,
      cleanValues: {
        fullName: cleanFullName,
        email: cleanEmail,
        phone: primaryPhone.number,
        altPhone: alternativePhone.number,
        ghanaCardNumber: cleanGhanaCard,
        city: cleanCity,
        address: cleanAddress,
        bio: cleanBio,
        refereeOneName: cleanRefereeOneName,
        refereeOnePhone:
          refereeOnePhone.number,
        refereeTwoName: cleanRefereeTwoName,
        refereeTwoPhone:
          refereeTwoPhone.number,
        yearsOfExperience: experience,
      },
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) {
      return;
    }

    setError("");

    const { errors, cleanValues } =
      validateForm();

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);

      const firstInvalidField =
        Object.keys(errors)[0];

      showError(errors[firstInvalidField]);

      window.setTimeout(() => {
        document
          .getElementById(firstInvalidField)
          ?.focus();
      }, 0);

      return;
    }

    try {
      setLoading(true);
      setFieldErrors({});

      const registrationData = new FormData();

      const textValues = {
        fullName: cleanValues.fullName,
        email: cleanValues.email,
        phone: cleanValues.phone,
        altPhone: cleanValues.altPhone,
        dateOfBirth: formData.dateOfBirth,
        ghanaCardNumber:
          cleanValues.ghanaCardNumber,
        profession: formData.profession,
        yearsOfExperience: String(
          cleanValues.yearsOfExperience
        ),
        region: formData.region,
        city: cleanValues.city,
        address: cleanValues.address,
        bio: cleanValues.bio,
        refereeOneName:
          cleanValues.refereeOneName,
        refereeOnePhone:
          cleanValues.refereeOnePhone,
        refereeTwoName:
          cleanValues.refereeTwoName,
        refereeTwoPhone:
          cleanValues.refereeTwoPhone,
        password: formData.password,
        acceptedTerms: String(
          formData.acceptedTerms
        ),
      };

      Object.entries(textValues).forEach(
        ([key, value]) => {
          registrationData.append(
            key,
            value
          );
        }
      );

      registrationData.append(
        "passportPhoto",
        formData.passportPhoto
      );

      registrationData.append(
        "ghanaCardPhoto",
        formData.ghanaCardPhoto
      );

      const response = await fetch(
        `${API_URL}/workers/register`,
        {
          method: "POST",
          body: registrationData,
        }
      );

      let result = {};

      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (!response.ok) {
        throw new Error(
          result.message ||
            "Worker registration failed."
        );
      }

      const token =
        result.token ||
        result.accessToken ||
        result.workerToken;

      const registeredWorker =
        result.worker ||
        result.user ||
        result.account;

      if (!token || !registeredWorker?._id) {
        console.error(
          "Invalid worker registration response:",
          result
        );

        throw new Error(
          "Registration succeeded, but a worker session was not created. Restart the backend and try again."
        );
      }

      clearPreviousSessions();

      localStorage.setItem("token", token);
      localStorage.setItem(
        "workerToken",
        token
      );
      localStorage.setItem(
        "workerId",
        String(registeredWorker._id)
      );
      localStorage.setItem(
        "worker",
        JSON.stringify(registeredWorker)
      );

      navigate(
        result.redirectTo ||
          "/worker",
        {
          replace: true,
          state: {
            registrationComplete: true,
            showPaymentDetails: true,
          },
        }
      );
    } catch (requestError) {
      console.error(
        "Worker registration error:",
        requestError
      );

      clearPreviousSessions();

      showError(
        requestError.message ||
          "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />

      <main className="min-h-screen bg-gray-100 px-4 pb-14 pt-24">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl bg-white shadow-lg">
          <header className="bg-green-700 p-8 text-white">
            <h1 className="text-3xl font-bold">
              Worker Registration
            </h1>

            <p className="mt-2 text-green-100">
              Register as a verified construction
              professional and gain access to
              diaspora-funded projects across Ghana.
            </p>
          </header>

          <form
            ref={formRef}
            onSubmit={handleSubmit}
            noValidate
            className="space-y-8 p-6 sm:p-8"
          >
            <div
              ref={messageRef}
              aria-live="polite"
            >
              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"
                >
                  <p className="font-semibold">
                    Check your registration details
                  </p>

                  <p className="mt-1 text-sm">
                    {error}
                  </p>
                </div>
              )}
            </div>

            <fieldset
              disabled={loading}
              className="space-y-8"
            >
              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">
                  Personal Information
                </h2>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Full Legal Name"
                    htmlFor="fullName"
                    error={fieldErrors.fullName}
                  >
                    <input
                      id="fullName"
                      name="fullName"
                      type="text"
                      value={formData.fullName}
                      onChange={handleChange}
                      maxLength={100}
                      autoComplete="name"
                      placeholder="Full legal name"
                      className={inputClass("fullName")}
                    />
                  </FormField>

                  <FormField
                    label="Email Address"
                    htmlFor="email"
                    error={fieldErrors.email}
                  >
                    <input
                      id="email"
                      name="email"
                      type="email"
                      value={formData.email}
                      onChange={handleChange}
                      maxLength={150}
                      autoComplete="email"
                      inputMode="email"
                      placeholder="worker@example.com"
                      className={inputClass("email")}
                    />
                  </FormField>

                  <FormField
                    label="Phone Number"
                    htmlFor="phone"
                    error={fieldErrors.phone}
                    help="Ghana country code: +233"
                  >
                    <PhoneInput
                      id="phone"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      className={inputClass("phone")}
                    />
                  </FormField>

                  <FormField
                    label="Alternative Phone Number"
                    htmlFor="altPhone"
                    error={fieldErrors.altPhone}
                    help="Optional. Ghana country code: +233"
                  >
                    <PhoneInput
                      id="altPhone"
                      name="altPhone"
                      value={formData.altPhone}
                      onChange={handleChange}
                      className={inputClass("altPhone")}
                    />
                  </FormField>

                  <FormField
                    label="Date of Birth"
                    htmlFor="dateOfBirth"
                    error={fieldErrors.dateOfBirth}
                  >
                    <input
                      id="dateOfBirth"
                      name="dateOfBirth"
                      type="date"
                      value={formData.dateOfBirth}
                      onChange={handleChange}
                      max={maximumDateOfBirth}
                      className={inputClass("dateOfBirth")}
                    />
                  </FormField>
                </div>
              </section>

              <section>
                <h2 className="mb-2 text-xl font-semibold text-gray-900">
                  Account Security
                </h2>

                <p className="mb-4 text-sm text-gray-600">
                  Use at least 12 characters with
                  uppercase and lowercase letters, a
                  number and a symbol.
                </p>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Create Password"
                    htmlFor="password"
                    error={fieldErrors.password}
                  >
                    <input
                      id="password"
                      name="password"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={formData.password}
                      onChange={handleChange}
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Create a strong password"
                      className={inputClass("password")}
                    />

                    {formData.password && (
                      <div className="mt-2">
                        <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                          <div
                            className={`h-full transition-all ${passwordStrength.colour}`}
                            style={{
                              width: `${
                                Math.max(
                                  passwordStrength.score,
                                  1
                                ) * 25
                              }%`,
                            }}
                          />
                        </div>

                        <p className="mt-1 text-xs text-gray-600">
                          Password strength:{" "}
                          <strong>
                            {passwordStrength.label}
                          </strong>
                        </p>
                      </div>
                    )}
                  </FormField>

                  <FormField
                    label="Confirm Password"
                    htmlFor="confirmPassword"
                    error={fieldErrors.confirmPassword}
                  >
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={
                        showPassword
                          ? "text"
                          : "password"
                      }
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      minLength={12}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Enter password again"
                      className={inputClass(
                        "confirmPassword"
                      )}
                    />
                  </FormField>
                </div>

                <label className="mt-4 inline-flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(event) =>
                      setShowPassword(
                        event.target.checked
                      )
                    }
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  Show passwords
                </label>
              </section>

              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">
                  Identity Verification
                </h2>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Ghana Card Number"
                    htmlFor="ghanaCardNumber"
                    error={fieldErrors.ghanaCardNumber}
                    help="Format: GHA-123456789-1"
                  >
                    <input
                      id="ghanaCardNumber"
                      name="ghanaCardNumber"
                      type="text"
                      value={formData.ghanaCardNumber}
                      onChange={handleChange}
                      maxLength={15}
                      autoCapitalize="characters"
                      placeholder="GHA-123456789-1"
                      className={inputClass(
                        "ghanaCardNumber"
                      )}
                    />
                  </FormField>

                  <FormField
                    label="Passport Photograph"
                    htmlFor="passportPhoto"
                    error={fieldErrors.passportPhoto}
                    help="JPG, PNG or WebP. Maximum 5 MB."
                  >
                    <input
                      id="passportPhoto"
                      name="passportPhoto"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleChange}
                      className={inputClass(
                        "passportPhoto"
                      )}
                    />
                  </FormField>

                  <FormField
                    label="Ghana Card Photograph"
                    htmlFor="ghanaCardPhoto"
                    error={fieldErrors.ghanaCardPhoto}
                    help="JPG, PNG or WebP. Maximum 5 MB."
                  >
                    <input
                      id="ghanaCardPhoto"
                      name="ghanaCardPhoto"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleChange}
                      className={inputClass(
                        "ghanaCardPhoto"
                      )}
                    />
                  </FormField>
                </div>
              </section>

              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">
                  Professional Information
                </h2>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="Profession"
                    htmlFor="profession"
                    error={fieldErrors.profession}
                  >
                    <select
                      id="profession"
                      name="profession"
                      value={formData.profession}
                      onChange={handleChange}
                      className={inputClass("profession")}
                    >
                      <option value="">
                        Select profession
                      </option>

                      {PROFESSIONS.map((profession) => (
                        <option
                          key={profession}
                          value={profession}
                        >
                          {profession}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    label="Years of Experience"
                    htmlFor="yearsOfExperience"
                    error={fieldErrors.yearsOfExperience}
                  >
                    <input
                      id="yearsOfExperience"
                      name="yearsOfExperience"
                      type="number"
                      value={formData.yearsOfExperience}
                      onChange={handleChange}
                      min="0"
                      max="80"
                      step="1"
                      inputMode="numeric"
                      placeholder="5"
                      className={inputClass(
                        "yearsOfExperience"
                      )}
                    />
                  </FormField>

                  <FormField
                    label="Region"
                    htmlFor="region"
                    error={fieldErrors.region}
                  >
                    <select
                      id="region"
                      name="region"
                      value={formData.region}
                      onChange={handleChange}
                      className={inputClass("region")}
                    >
                      <option value="">
                        Select region
                      </option>

                      {GHANA_REGIONS.map((region) => (
                        <option
                          key={region}
                          value={region}
                        >
                          {region}
                        </option>
                      ))}
                    </select>
                  </FormField>

                  <FormField
                    label="City / District"
                    htmlFor="city"
                    error={fieldErrors.city}
                  >
                    <input
                      id="city"
                      name="city"
                      type="text"
                      value={formData.city}
                      onChange={handleChange}
                      maxLength={100}
                      autoComplete="address-level2"
                      placeholder="City or district"
                      className={inputClass("city")}
                    />
                  </FormField>
                </div>

                <div className="mt-4 space-y-4">
                  <FormField
                    label="Residential Address"
                    htmlFor="address"
                    error={fieldErrors.address}
                  >
                    <textarea
                      id="address"
                      name="address"
                      rows={2}
                      value={formData.address}
                      onChange={handleChange}
                      maxLength={300}
                      autoComplete="street-address"
                      placeholder="Residential address"
                      className={inputClass("address")}
                    />
                  </FormField>

                  <FormField
                    label="Professional Experience and Services"
                    htmlFor="bio"
                    error={fieldErrors.bio}
                    help={`${formData.bio.length}/1000 characters`}
                  >
                    <textarea
                      id="bio"
                      name="bio"
                      rows={4}
                      value={formData.bio}
                      onChange={handleChange}
                      maxLength={1000}
                      placeholder="Describe your experience, skills and services"
                      className={inputClass("bio")}
                    />
                  </FormField>
                </div>
              </section>

              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">
                  References
                </h2>

                <div className="grid gap-4 md:grid-cols-2">
                  <FormField
                    label="First Referee Name"
                    htmlFor="refereeOneName"
                    error={fieldErrors.refereeOneName}
                  >
                    <input
                      id="refereeOneName"
                      name="refereeOneName"
                      type="text"
                      value={formData.refereeOneName}
                      onChange={handleChange}
                      maxLength={100}
                      placeholder="First referee name"
                      className={inputClass(
                        "refereeOneName"
                      )}
                    />
                  </FormField>

                  <FormField
                    label="First Referee Phone"
                    htmlFor="refereeOnePhone"
                    error={fieldErrors.refereeOnePhone}
                  >
                    <PhoneInput
                      id="refereeOnePhone"
                      name="refereeOnePhone"
                      value={formData.refereeOnePhone}
                      onChange={handleChange}
                      className={inputClass(
                        "refereeOnePhone"
                      )}
                    />
                  </FormField>

                  <FormField
                    label="Second Referee Name"
                    htmlFor="refereeTwoName"
                    error={fieldErrors.refereeTwoName}
                  >
                    <input
                      id="refereeTwoName"
                      name="refereeTwoName"
                      type="text"
                      value={formData.refereeTwoName}
                      onChange={handleChange}
                      maxLength={100}
                      placeholder="Second referee name"
                      className={inputClass(
                        "refereeTwoName"
                      )}
                    />
                  </FormField>

                  <FormField
                    label="Second Referee Phone"
                    htmlFor="refereeTwoPhone"
                    error={fieldErrors.refereeTwoPhone}
                  >
                    <PhoneInput
                      id="refereeTwoPhone"
                      name="refereeTwoPhone"
                      value={formData.refereeTwoPhone}
                      onChange={handleChange}
                      className={inputClass(
                        "refereeTwoPhone"
                      )}
                    />
                  </FormField>
                </div>
              </section>

              <section className="rounded-lg border border-yellow-300 bg-yellow-50 p-5">
                <h3 className="text-lg font-bold text-yellow-800">
                  Worker Verification & Approval Fee
                </h3>

                <p className="mt-3 text-3xl font-bold text-green-700">
                  GH₵100
                </p>

                <p className="mt-3 text-gray-700">
                  Bank and Mobile Money payment
                  instructions will be shown
                  immediately after registration.
                </p>
              </section>

              <section className="rounded-lg border border-green-200 bg-green-50 p-5">
                <h3 className="font-semibold text-green-700">
                  Benefits of Joining GoBuild Ghana
                </h3>

                <ul className="mt-3 list-inside list-disc space-y-2 text-gray-700">
                  <li>
                    Access to diaspora-funded projects
                  </li>
                  <li>
                    Verified professional profile
                  </li>
                  <li>
                    Project matching opportunities
                  </li>
                  <li>
                    Professional exposure
                  </li>
                  <li>
                    Long-term work opportunities
                  </li>
                </ul>
              </section>

              <div>
                <div className="flex items-start gap-3">
                  <input
                    id="acceptedTerms"
                    type="checkbox"
                    name="acceptedTerms"
                    checked={formData.acceptedTerms}
                    onChange={handleChange}
                    aria-invalid={Boolean(
                      fieldErrors.acceptedTerms
                    )}
                    className="mt-1 h-4 w-4 rounded border-gray-300"
                  />

                  <label
                    htmlFor="acceptedTerms"
                    className="text-sm text-gray-700"
                  >
                    I consent to identity verification,
                    reference checks and agree to the
                    platform Terms & Conditions.
                  </label>
                </div>

                {fieldErrors.acceptedTerms && (
                  <p className="mt-2 text-sm text-red-600">
                    {fieldErrors.acceptedTerms}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-green-700 py-4 font-semibold text-white transition hover:bg-green-800 focus:outline-none focus:ring-4 focus:ring-green-200 disabled:cursor-not-allowed disabled:bg-green-400"
              >
                {loading
                  ? "Creating worker account..."
                  : "Submit Worker Registration"}
              </button>
            </fieldset>
          </form>
        </div>
      </main>

      <Footer />
    </>
  );
}

function FormField({
  label,
  htmlFor,
  error,
  help,
  children,
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-2 block font-medium text-gray-900"
      >
        {label}
      </label>

      {children}

      {error ? (
        <p
          id={`${htmlFor}-error`}
          className="mt-1.5 text-sm text-red-600"
        >
          {error}
        </p>
      ) : help ? (
        <p className="mt-1.5 text-xs text-gray-500">
          {help}
        </p>
      ) : null}
    </div>
  );
}

function PhoneInput({
  id,
  name,
  value,
  onChange,
  className,
}) {
  return (
    <div className="flex">
      <span className="inline-flex min-w-16 items-center justify-center rounded-l-lg border border-r-0 border-gray-300 bg-gray-100 px-3 text-sm font-semibold text-gray-600">
        +233
      </span>

      <input
        id={id}
        name={name}
        type="tel"
        value={value}
        onChange={onChange}
        maxLength={20}
        inputMode="tel"
        placeholder="24 123 4567"
        className={`${className} rounded-l-none`}
      />
    </div>
  );
}
