import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const COUNTRY_OPTIONS = [
  ["United Kingdom", "GB", "+44"], ["United States", "US", "+1"],
  ["Canada", "CA", "+1"], ["Belgium", "BE", "+32"],
  ["Germany", "DE", "+49"], ["Netherlands", "NL", "+31"],
  ["France", "FR", "+33"], ["Ireland", "IE", "+353"],
  ["Italy", "IT", "+39"], ["Spain", "ES", "+34"],
  ["Norway", "NO", "+47"], ["Sweden", "SE", "+46"],
  ["Denmark", "DK", "+45"], ["Switzerland", "CH", "+41"],
  ["Ghana", "GH", "+233"], ["Nigeria", "NG", "+234"],
  ["South Africa", "ZA", "+27"], ["Australia", "AU", "+61"],
  ["New Zealand", "NZ", "+64"],
].map(([name, code, dialCode]) => ({ name, code, dialCode }));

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

const initialFormData = {
  fullName: "", email: "", phone: "", country: "", countryCode: "",
  city: "", projectLocation: "", reasonForJoining: "", password: "",
  confirmPassword: "", profilePhoto: null, acceptedTerms: false,
};

const normaliseSpaces = (value) => String(value || "").replace(/\s+/g, " ").trim();
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

const validatePassword = (password) => {
  if (typeof password !== "string" || password.length < 12) return "Password must contain at least 12 characters.";
  if (password.length > 128) return "Password cannot exceed 128 characters.";
  if (!/[a-z]/.test(password)) return "Password must contain a lowercase letter.";
  if (!/[A-Z]/.test(password)) return "Password must contain an uppercase letter.";
  if (!/[0-9]/.test(password)) return "Password must contain a number.";
  if (!/[^A-Za-z0-9\s]/.test(password)) return "Password must contain a symbol.";
  return "";
};

const calculatePasswordStrength = (password) => {
  if (!password) return { score: 0, label: "", colour: "bg-slate-200" };
  let score = 0;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9\s]/.test(password)) score += 1;
  const levels = [
    { label: "Very weak", colour: "bg-red-500" },
    { label: "Weak", colour: "bg-orange-500" },
    { label: "Good", colour: "bg-yellow-500" },
    { label: "Strong", colour: "bg-green-500" },
    { label: "Very strong", colour: "bg-emerald-600" },
  ];
  return { score, ...levels[score] };
};

const clearPreviousSessions = () => {
  ["token", "clientId", "client", "workerToken", "workerId", "worker", "adminToken", "admin"]
    .forEach((key) => localStorage.removeItem(key));
};

export default function DiasporaRegistration() {
  const navigate = useNavigate();
  const messageRef = useRef(null);
  const [formData, setFormData] = useState(initialFormData);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const passwordStrength = useMemo(
    () => calculatePasswordStrength(formData.password),
    [formData.password]
  );
  const selectedCountry = COUNTRY_OPTIONS.find((country) => country.code === formData.countryCode);

  const showError = (message, fieldName = "") => {
    setError(message);
    if (fieldName) setFieldErrors((current) => ({ ...current, [fieldName]: message }));
    window.setTimeout(() => messageRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
  };

  const clearFieldError = (name) => {
    setFieldErrors((current) => {
      if (!current[name]) return current;
      const updated = { ...current };
      delete updated[name];
      return updated;
    });
  };

  const handleChange = (event) => {
    const { name, value, type, checked, files } = event.target;
    setError("");
    clearFieldError(name);

    if (name === "countryCode") {
      const country = COUNTRY_OPTIONS.find((option) => option.code === value);
      setFormData((current) => ({
        ...current,
        countryCode: value,
        country: country?.name || "",
        phone: "",
      }));
      clearFieldError("phone");
      return;
    }

    if (type === "file") {
      const file = files?.[0] || null;
      if (!file) {
        setFormData((current) => ({ ...current, profilePhoto: null }));
        return;
      }
      if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
        event.target.value = "";
        showError("Profile photo must be a JPG, PNG or WebP image.", "profilePhoto");
        return;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        event.target.value = "";
        showError("Profile photo cannot exceed 5 MB.", "profilePhoto");
        return;
      }
      setFormData((current) => ({ ...current, profilePhoto: file }));
      return;
    }

    setFormData((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const validateForm = () => {
    const errors = {};
    const cleanFullName = normaliseSpaces(formData.fullName);
    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanCity = normaliseSpaces(formData.city);
    let parsedPhone = null;

    if (cleanFullName.length < 2) errors.fullName = "Enter your full name.";
    else if (cleanFullName.length > 100) errors.fullName = "Full name cannot exceed 100 characters.";
    else if (!/^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(cleanFullName)) errors.fullName = "Full name contains unsupported characters.";

    if (!cleanEmail) errors.email = "Email address is required.";
    else if (cleanEmail.length > 150) errors.email = "Email address cannot exceed 150 characters.";
    else if (!isValidEmail(cleanEmail)) errors.email = "Enter a valid email address.";

    if (!formData.countryCode) errors.countryCode = "Select your country of residence.";

    if (!formData.phone.trim()) errors.phone = "Phone number is required.";
    else if (formData.countryCode) {
      try {
        parsedPhone = parsePhoneNumberFromString(formData.phone.trim(), formData.countryCode);
        if (!parsedPhone?.isValid()) errors.phone = "Enter a valid telephone number for the selected country.";
        else if (parsedPhone.country && parsedPhone.country !== formData.countryCode) errors.phone = "The telephone number does not match the selected country.";
      } catch {
        errors.phone = "Enter a valid telephone number.";
      }
    }

    if (!cleanCity) errors.city = "City is required.";
    else if (cleanCity.length > 100) errors.city = "City cannot exceed 100 characters.";
    if (!GHANA_REGIONS.includes(formData.projectLocation)) errors.projectLocation = "Select a valid project region in Ghana.";
    if (!PROJECT_TYPES.includes(formData.reasonForJoining)) errors.reasonForJoining = "Select the purpose of the project.";

    const passwordError = validatePassword(formData.password);
    if (passwordError) errors.password = passwordError;
    if (!formData.confirmPassword) errors.confirmPassword = "Confirm your password.";
    else if (formData.password !== formData.confirmPassword) errors.confirmPassword = "Passwords do not match.";
    if (!formData.acceptedTerms) errors.acceptedTerms = "You must accept the Terms and Conditions and Privacy Policy.";

    return {
      errors,
      cleanValues: {
        fullName: cleanFullName,
        email: cleanEmail,
        phone: parsedPhone?.number || "",
        city: cleanCity,
      },
    };
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;
    setError("");

    const { errors, cleanValues } = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstInvalidField = Object.keys(errors)[0];
      showError(errors[firstInvalidField]);
      window.setTimeout(() => document.getElementById(firstInvalidField)?.focus(), 0);
      return;
    }

    try {
      setLoading(true);
      setFieldErrors({});
      const registrationData = new FormData();
      registrationData.append("fullName", cleanValues.fullName);
      registrationData.append("email", cleanValues.email);
      registrationData.append("phone", cleanValues.phone);
      registrationData.append("country", formData.country);
      registrationData.append("countryCode", formData.countryCode);
      registrationData.append("city", cleanValues.city);
      registrationData.append("projectLocation", formData.projectLocation);
      registrationData.append("reasonForJoining", formData.reasonForJoining);
      registrationData.append("password", formData.password);
      registrationData.append("acceptedTerms", String(formData.acceptedTerms));
      if (formData.profilePhoto) registrationData.append("profilePhoto", formData.profilePhoto);

      const response = await fetch(`${API_URL}/diaspora/register`, {
        method: "POST",
        body: registrationData,
      });

      let result = {};
      try { result = await response.json(); } catch { result = {}; }
      if (!response.ok) throw new Error(result.message || "Registration failed.");

      const token = result.token || result.accessToken;
      const registeredClient = result.client || result.diaspora || result.user;
      if (!token || !registeredClient?._id) {
        console.error("Invalid registration response:", result);
        throw new Error("Registration succeeded, but a client session was not created. Restart the backend and try again.");
      }

      clearPreviousSessions();
      localStorage.setItem("token", token);
      localStorage.setItem("clientId", String(registeredClient._id));
      localStorage.setItem("client", JSON.stringify(registeredClient));

      navigate(result.redirectTo || "/client", {
        replace: true,
        state: { registrationComplete: true, showPaymentDetails: true },
      });
    } catch (requestError) {
      console.error("Diaspora registration error:", requestError);
      clearPreviousSessions();
      showError(requestError.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (fieldName) =>
    `w-full rounded-lg border p-3 outline-none transition disabled:cursor-not-allowed disabled:bg-gray-100 ${
      fieldErrors[fieldName]
        ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-2 focus:ring-red-100"
        : "border-gray-300 focus:border-yellow-600 focus:ring-2 focus:ring-yellow-100"
    }`;

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-gray-100 px-4 pb-14 pt-24">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-2xl bg-white shadow-lg">
          <header className="bg-yellow-600 p-8 text-white">
            <h1 className="text-3xl font-bold">Diaspora Registration</h1>
            <p className="mt-2 text-yellow-100">Join GoBuild Ghana and build safely through verified workers, transparent pricing and professional project supervision.</p>
          </header>

          <form onSubmit={handleSubmit} noValidate className="space-y-8 p-6 sm:p-8">
            <div ref={messageRef} aria-live="polite">
              {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700"><p className="font-semibold">Check your registration details</p><p className="mt-1 text-sm">{error}</p></div>}
            </div>

            <fieldset disabled={loading} className="space-y-8">
              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">Personal Information</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField label="Full Name" htmlFor="fullName" error={fieldErrors.fullName}><input id="fullName" name="fullName" value={formData.fullName} onChange={handleChange} maxLength={100} autoComplete="name" placeholder="John Doe" className={inputClass("fullName")} /></FormField>
                  <FormField label="Email Address" htmlFor="email" error={fieldErrors.email}><input id="email" name="email" type="email" value={formData.email} onChange={handleChange} maxLength={150} autoComplete="email" placeholder="john@example.com" className={inputClass("email")} /></FormField>
                  <FormField label="Country of Residence" htmlFor="countryCode" error={fieldErrors.countryCode}><select id="countryCode" name="countryCode" value={formData.countryCode} onChange={handleChange} className={inputClass("countryCode")}><option value="">Select country</option>{COUNTRY_OPTIONS.map((country) => <option key={country.code} value={country.code}>{country.name} ({country.dialCode})</option>)}</select></FormField>
                  <FormField label="WhatsApp / Phone Number" htmlFor="phone" error={fieldErrors.phone} help={selectedCountry ? `Country code: ${selectedCountry.dialCode}` : "Select your country first."}><div className="flex"><span className="inline-flex min-w-16 items-center justify-center rounded-l-lg border border-r-0 border-gray-300 bg-gray-100 px-3 text-sm font-semibold text-gray-600">{selectedCountry?.dialCode || "+"}</span><input id="phone" name="phone" type="tel" value={formData.phone} onChange={handleChange} disabled={loading || !formData.countryCode} placeholder="7123 456789" className={`${inputClass("phone")} rounded-l-none`} /></div></FormField>
                  <FormField label="City" htmlFor="city" error={fieldErrors.city}><input id="city" name="city" value={formData.city} onChange={handleChange} maxLength={100} placeholder="Northampton" className={inputClass("city")} /></FormField>
                </div>
              </section>

              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">Project Information</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField label="Project Location in Ghana" htmlFor="projectLocation" error={fieldErrors.projectLocation}><select id="projectLocation" name="projectLocation" value={formData.projectLocation} onChange={handleChange} className={inputClass("projectLocation")}><option value="">Select region</option>{GHANA_REGIONS.map((region) => <option key={region} value={region}>{region}</option>)}</select></FormField>
                  <FormField label="Purpose of Project" htmlFor="reasonForJoining" error={fieldErrors.reasonForJoining}><select id="reasonForJoining" name="reasonForJoining" value={formData.reasonForJoining} onChange={handleChange} className={inputClass("reasonForJoining")}><option value="">Select project type</option>{PROJECT_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}</select></FormField>
                </div>
              </section>

              <section>
                <h2 className="mb-2 text-xl font-semibold text-gray-900">Account Security</h2>
                <p className="mb-4 text-sm text-gray-600">Use at least 12 characters with uppercase and lowercase letters, a number and a symbol.</p>
                <div className="grid gap-4 md:grid-cols-2">
                  <FormField label="Password" htmlFor="password" error={fieldErrors.password}><input id="password" name="password" type={showPassword ? "text" : "password"} value={formData.password} onChange={handleChange} maxLength={128} autoComplete="new-password" className={inputClass("password")} />{formData.password && <div className="mt-2"><div className="h-2 overflow-hidden rounded-full bg-gray-200"><div className={`h-full ${passwordStrength.colour}`} style={{ width: `${Math.max(passwordStrength.score, 1) * 25}%` }} /></div><p className="mt-1 text-xs text-gray-600">Password strength: <strong>{passwordStrength.label}</strong></p></div>}</FormField>
                  <FormField label="Confirm Password" htmlFor="confirmPassword" error={fieldErrors.confirmPassword}><input id="confirmPassword" name="confirmPassword" type={showPassword ? "text" : "password"} value={formData.confirmPassword} onChange={handleChange} maxLength={128} autoComplete="new-password" className={inputClass("confirmPassword")} /></FormField>
                </div>
                <label className="mt-4 inline-flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />Show passwords</label>
              </section>

              <section>
                <h2 className="mb-4 text-xl font-semibold text-gray-900">Profile Photo</h2>
                <FormField label="Passport-size Profile Photo" htmlFor="profilePhoto" error={fieldErrors.profilePhoto} help="Optional. JPG, PNG or WebP only. Maximum 5 MB."><input id="profilePhoto" name="profilePhoto" type="file" accept="image/png,image/jpeg,image/webp" onChange={handleChange} className={inputClass("profilePhoto")} /></FormField>
              </section>

              <section className="rounded-lg border border-yellow-300 bg-yellow-50 p-5"><h3 className="text-lg font-bold text-yellow-800">Diaspora Membership & Verification Fee</h3><p className="mt-3 text-3xl font-bold text-green-700">GH₵1,000</p><p className="mt-3 text-gray-700">Bank and Mobile Money payment instructions will be shown immediately after registration.</p></section>
              <section className="rounded-lg border border-blue-200 bg-blue-50 p-5"><h3 className="text-lg font-bold text-blue-800">Project Supervision & Management Commission</h3><p className="mt-3 text-gray-700">Approved projects are subject to a 5%–10% project supervision and management commission.</p></section>

              <div>
                <label className="flex items-start gap-3 text-sm text-gray-700"><input id="acceptedTerms" type="checkbox" name="acceptedTerms" checked={formData.acceptedTerms} onChange={handleChange} className="mt-1 h-4 w-4" />I agree to the Terms & Conditions and Privacy Policy.</label>
                {fieldErrors.acceptedTerms && <p className="mt-2 text-sm text-red-600">{fieldErrors.acceptedTerms}</p>}
              </div>

              <button type="submit" disabled={loading} className="w-full rounded-lg bg-yellow-600 py-4 font-semibold text-white transition hover:bg-yellow-700 disabled:cursor-not-allowed disabled:bg-yellow-300">{loading ? "Creating account..." : "Create Account"}</button>
            </fieldset>
          </form>
        </div>
      </main>
      <Footer />
    </>
  );
}

function FormField({ label, htmlFor, error, help, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block font-medium text-gray-900">{label}</label>
      {children}
      {error ? <p id={`${htmlFor}-error`} className="mt-1.5 text-sm text-red-600">{error}</p> : help ? <p className="mt-1.5 text-xs text-gray-500">{help}</p> : null}
    </div>
  );
}
