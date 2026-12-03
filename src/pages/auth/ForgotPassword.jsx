import { useState } from "react";
import { Link } from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);

export default function ForgotPassword() {
  const [formData, setFormData] = useState({
    email: "",
    accountType: "client",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));

    setError("");
    setSuccess("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading) return;

    const email = formData.email
      .trim()
      .toLowerCase();

    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const response = await fetch(
        `${API_URL}/password-reset/request`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            email,
            accountType: formData.accountType,
          }),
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
            "Unable to process the password reset request."
        );
      }

      setSuccess(
        result.message ||
          "If an account exists for that email address, a password reset link has been sent."
      );

      setFormData((current) => ({
        ...current,
        email: "",
      }));
    } catch (requestError) {
      console.error(
        "Password reset request error:",
        requestError
      );

      setError(
        requestError.message ||
          "Unable to process the password reset request."
      );
    } finally {
      setLoading(false);
    }
  };

  const loginPath =
    formData.accountType === "worker"
      ? "/worker/login"
      : "/login";

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 sm:py-20">
      <section className="mx-auto w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-xl">
        <header className="bg-gradient-to-br from-slate-950 via-emerald-950 to-emerald-700 px-6 py-8 text-white sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-3"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400 font-black text-slate-950">
              G
            </span>
            <span className="font-black">
              GoBuild Ghana
            </span>
          </Link>

          <h1 className="mt-8 text-3xl font-black">
            Recover your password
          </h1>

          <p className="mt-2 text-sm leading-6 text-emerald-100">
            Choose your account type and enter the email address used during registration.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 p-6 sm:p-8"
        >
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-700"
            >
              {success}
            </div>
          )}

          <fieldset disabled={loading}>
            <legend className="mb-3 block font-bold text-slate-900">
              Account type
            </legend>

            <div className="grid gap-3 sm:grid-cols-2">
              <AccountTypeOption
                value="client"
                label="Diaspora client"
                description="Client portal account"
                selected={
                  formData.accountType === "client"
                }
                onChange={handleChange}
              />

              <AccountTypeOption
                value="worker"
                label="Worker"
                description="Worker portal account"
                selected={
                  formData.accountType === "worker"
                }
                onChange={handleChange}
              />
            </div>
          </fieldset>

          <div>
            <label
              htmlFor="email"
              className="mb-2 block font-bold text-slate-900"
            >
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              inputMode="email"
              maxLength={150}
              placeholder="you@example.com"
              disabled={loading}
              className="w-full rounded-xl border border-slate-300 px-4 py-3.5 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-700 px-5 py-3.5 font-bold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 disabled:cursor-not-allowed disabled:bg-emerald-400"
          >
            {loading
              ? "Sending reset link..."
              : "Send password reset link"}
          </button>

          <p className="text-center text-sm text-slate-600">
            Remembered your password?{" "}
            <Link
              to={loginPath}
              className="font-bold text-emerald-700 hover:text-emerald-800"
            >
              Return to sign in
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}

function AccountTypeOption({
  value,
  label,
  description,
  selected,
  onChange,
}) {
  return (
    <label
      className={`cursor-pointer rounded-2xl border p-4 transition ${
        selected
          ? "border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100"
          : "border-slate-200 bg-white hover:border-emerald-300"
      }`}
    >
      <input
        type="radio"
        name="accountType"
        value={value}
        checked={selected}
        onChange={onChange}
        className="sr-only"
      />

      <span className="block font-black text-slate-950">
        {label}
      </span>

      <span className="mt-1 block text-xs text-slate-500">
        {description}
      </span>
    </label>
  );
}
