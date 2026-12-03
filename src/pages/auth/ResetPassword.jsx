import { useMemo, useState } from "react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const validatePassword = (password) => {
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

const getPasswordStrength = (password) => {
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
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/[0-9]/.test(password) && /[^A-Za-z0-9\s]/.test(password)) score += 1;

  const levels = [
    { label: "Very weak", colour: "bg-red-500" },
    { label: "Weak", colour: "bg-orange-500" },
    { label: "Good", colour: "bg-yellow-500" },
    { label: "Strong", colour: "bg-green-500" },
    { label: "Very strong", colour: "bg-emerald-600" },
  ];

  return {
    score,
    ...levels[score],
  };
};

export default function ResetPassword() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const token =
    searchParams.get("token")?.trim() || "";

  const accountType =
    searchParams.get("accountType") === "worker"
      ? "worker"
      : "client";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const passwordStrength = useMemo(
    () => getPasswordStrength(password),
    [password]
  );

  const loginPath =
    accountType === "worker"
      ? "/worker/login"
      : "/login";

  const invalidLink = !token;

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (loading || invalidLink) return;

    setError("");
    setSuccess("");

    const passwordError =
      validatePassword(password);

    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch(
        `${API_URL}/password-reset/confirm`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            token,
            accountType,
            password,
            confirmPassword,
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
            "Unable to reset the password."
        );
      }

      setPassword("");
      setConfirmPassword("");
      setSuccess(
        result.message ||
          "Your password has been reset successfully."
      );

      window.setTimeout(() => {
        navigate(
          result.loginPath || loginPath,
          {
            replace: true,
            state: {
              passwordResetComplete: true,
            },
          }
        );
      }, 1800);
    } catch (requestError) {
      console.error(
        "Password reset confirmation error:",
        requestError
      );

      setError(
        requestError.message ||
          "Unable to reset the password."
      );
    } finally {
      setLoading(false);
    }
  };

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
            Set a new password
          </h1>

          <p className="mt-2 text-sm leading-6 text-emerald-100">
            Create a new password for your {accountType} account.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-6 p-6 sm:p-8"
        >
          {invalidLink && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
              This password reset link is invalid or incomplete. Request a new reset link.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-700"
            >
              {success} Redirecting to sign in...
            </div>
          )}

          <fieldset
            disabled={loading || invalidLink || Boolean(success)}
            className="space-y-5"
          >
            <div>
              <label
                htmlFor="password"
                className="mb-2 block font-bold text-slate-900"
              >
                New password
              </label>

              <input
                id="password"
                type={
                  showPasswords
                    ? "text"
                    : "password"
                }
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setError("");
                }}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Create a strong password"
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
              />

              {password && (
                <div className="mt-3">
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full transition-all ${passwordStrength.colour}`}
                      style={{
                        width: `${Math.max(
                          passwordStrength.score,
                          1
                        ) * 25}%`,
                      }}
                    />
                  </div>

                  <p className="mt-1 text-xs text-slate-500">
                    Password strength:{" "}
                    <strong>
                      {passwordStrength.label}
                    </strong>
                  </p>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="confirmPassword"
                className="mb-2 block font-bold text-slate-900"
              >
                Confirm new password
              </label>

              <input
                id="confirmPassword"
                type={
                  showPasswords
                    ? "text"
                    : "password"
                }
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  setError("");
                }}
                minLength={12}
                maxLength={128}
                autoComplete="new-password"
                placeholder="Enter the password again"
                className="w-full rounded-xl border border-slate-300 px-4 py-3.5 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-100 disabled:bg-slate-100"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={showPasswords}
                onChange={(event) =>
                  setShowPasswords(
                    event.target.checked
                  )
                }
                className="h-4 w-4 rounded border-slate-300"
              />
              Show passwords
            </label>

            <div className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
              Use at least 12 characters with uppercase and lowercase letters, a number and a symbol.
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-700 px-5 py-3.5 font-bold text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-200 disabled:cursor-not-allowed disabled:bg-emerald-400"
            >
              {loading
                ? "Updating password..."
                : "Set new password"}
            </button>
          </fieldset>

          <div className="flex flex-col gap-3 text-center text-sm">
            {invalidLink && (
              <Link
                to="/forgot-password"
                className="font-bold text-emerald-700"
              >
                Request a new reset link
              </Link>
            )}

            <Link
              to={loginPath}
              className="font-bold text-slate-600 hover:text-emerald-700"
            >
              Return to sign in
            </Link>
          </div>
        </form>
      </section>
    </main>
  );
}
