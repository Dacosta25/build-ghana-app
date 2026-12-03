import {
  useRef,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function PortalLoginForm({
  title,
  description,
  endpoint,
  portalPath,
  registrationPath,
  registrationLabel,
  tokenStorageKey,
  accountStorageKey,
  accountResponseKey,
  accent = "blue",
}) {
  const navigate =
    useNavigate();

  const errorRef =
    useRef(null);

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [
    showPassword,
    setShowPassword,
  ] = useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState("");

  const [fieldErrors, setFieldErrors] =
    useState({});

  const colours =
    accent === "green"
      ? {
          button:
            "bg-green-700 hover:bg-green-800 focus:ring-green-200 disabled:bg-green-400",

          focus:
            "focus:border-green-600 focus:ring-green-100",

          action:
            "text-green-700 hover:text-green-900",

          icon:
            "bg-green-700 shadow-green-700/20",
        }
      : {
          button:
            "bg-blue-700 hover:bg-blue-800 focus:ring-blue-200 disabled:bg-blue-400",

          focus:
            "focus:border-blue-600 focus:ring-blue-100",

          action:
            "text-blue-700 hover:text-blue-900",

          icon:
            "bg-blue-700 shadow-blue-700/20",
        };

  const clearFieldError = (
    fieldName
  ) => {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const updated = {
        ...current,
      };

      delete updated[fieldName];

      return updated;
    });
  };

  const showError = (
    message,
    errors = {}
  ) => {
    setError(message);
    setFieldErrors(errors);

    window.setTimeout(() => {
      errorRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 0);
  };

  const validateForm = () => {
    const errors = {};

    const cleanEmail =
      email
        .trim()
        .toLowerCase();

    if (!cleanEmail) {
      errors.email =
        "Email address is required.";
    } else if (
      cleanEmail.length > 150
    ) {
      errors.email =
        "Email address cannot exceed 150 characters.";
    } else if (
      !EMAIL_PATTERN.test(
        cleanEmail
      )
    ) {
      errors.email =
        "Enter a valid email address.";
    }

    if (!password) {
      errors.password =
        "Password is required.";
    } else if (
      password.length > 128
    ) {
      errors.password =
        "Invalid email address or password.";
    }

    return {
      errors,
      cleanEmail,
    };
  };

  const login = async (event) => {
    event.preventDefault();

    if (loading) {
      return;
    }

    setError("");

    const {
      errors,
      cleanEmail,
    } = validateForm();

    if (
      Object.keys(errors).length >
      0
    ) {
      showError(
        Object.values(errors)[0],
        errors
      );

      return;
    }

    try {
      setLoading(true);
      setFieldErrors({});

      localStorage.removeItem(
        tokenStorageKey
      );

      localStorage.removeItem(
        accountStorageKey
      );

      const response =
        await fetch(endpoint, {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",

            Accept:
              "application/json",
          },

          body: JSON.stringify({
            email:
              cleanEmail,

            password,
          }),
        });

      let data = {};

      try {
        data =
          await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            (
              response.status === 429
                ? "Too many sign-in attempts. Please wait before trying again."
                : "Invalid email address or password."
            )
        );
      }

      const account =
        data[
          accountResponseKey
        ];

      if (
        typeof data.token !==
          "string" ||
        !data.token
      ) {
        throw new Error(
          "The server did not return an authentication token."
        );
      }

      if (!account?._id) {
        throw new Error(
          "The server did not return the account information."
        );
      }

      localStorage.setItem(
        tokenStorageKey,
        data.token
      );

      localStorage.setItem(
        accountStorageKey,
        JSON.stringify(account)
      );

      navigate(
        portalPath,
        {
          replace: true,
        }
      );
    } catch (requestError) {
      console.error(
        `${title} error:`,
        requestError
      );

      localStorage.removeItem(
        tokenStorageKey
      );

      localStorage.removeItem(
        accountStorageKey
      );

      showError(
        requestError.message ||
          "Sign-in failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (
    fieldName
  ) =>
    `w-full rounded-xl border bg-white px-4 py-3.5 text-slate-900 outline-none transition placeholder:text-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 ${
      fieldErrors[fieldName]
        ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-4 focus:ring-red-100"
        : `border-slate-300 focus:ring-4 ${colours.focus}`
    }`;

  return (
    <>
      <div>
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-lg ${colours.icon}`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            className="h-6 w-6"
          >
            <path
              d="M12 13a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"
              stroke="currentColor"
              strokeWidth="1.7"
            />

            <path
              d="M4.5 21a7.5 7.5 0 0 1 15 0"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </span>

        <h2 className="mt-6 text-3xl font-black tracking-tight text-slate-950">
          {title}
        </h2>

        <p className="mt-2 leading-6 text-slate-500">
          {description}
        </p>
      </div>

      <form
        onSubmit={login}
        noValidate
        className="mt-8"
      >
        <div
          ref={errorRef}
          aria-live="polite"
        >
          {error && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-red-100 font-bold"
              >
                !
              </span>

              <div>
                <p className="font-bold">
                  Sign-in failed
                </p>

                <p className="mt-1 text-sm">
                  {error}
                </p>
              </div>
            </div>
          )}
        </div>

        <fieldset
          disabled={loading}
        >
          <div>
            <label
              htmlFor={`${accountResponseKey}-email`}
              className="mb-2 block text-sm font-bold text-slate-800"
            >
              Email address
            </label>

            <input
              id={`${accountResponseKey}-email`}
              name="email"
              type="email"
              value={email}
              onChange={(event) => {
                setEmail(
                  event.target.value
                );

                setError("");
                clearFieldError(
                  "email"
                );
              }}
              required
              maxLength={150}
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              placeholder="name@example.com"
              aria-invalid={
                Boolean(
                  fieldErrors.email
                )
              }
              className={inputClass(
                "email"
              )}
            />

            {fieldErrors.email && (
              <p className="mt-1.5 text-sm text-red-600">
                {
                  fieldErrors.email
                }
              </p>
            )}
          </div>

          <div className="mt-5">
            <label
              htmlFor={`${accountResponseKey}-password`}
              className="mb-2 block text-sm font-bold text-slate-800"
            >
              Password
            </label>

            <div className="relative">
              <input
                id={`${accountResponseKey}-password`}
                name="password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                value={password}
                onChange={(event) => {
                  setPassword(
                    event.target.value
                  );

                  setError("");
                  clearFieldError(
                    "password"
                  );
                }}
                required
                maxLength={128}
                autoComplete="current-password"
                placeholder="Enter your password"
                aria-invalid={
                  Boolean(
                    fieldErrors.password
                  )
                }
                className={`${inputClass(
                  "password"
                )} pr-20`}
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword(
                    (current) =>
                      !current
                  )
                }
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                aria-pressed={
                  showPassword
                }
                className={`absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-sm font-bold transition hover:bg-slate-100 ${colours.action}`}
              >
                {showPassword
                  ? "Hide"
                  : "Show"}
              </button>
            </div>

            {fieldErrors.password && (
              <p className="mt-1.5 text-sm text-red-600">
                {
                  fieldErrors.password
                }
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className={`mt-7 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 font-bold text-white shadow-lg transition focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:shadow-none ${colours.button}`}
          >
            {loading && (
              <span
                aria-hidden="true"
                className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white"
              />
            )}

            {loading
              ? "Signing in..."
              : "Sign in"}
          </button>
        </fieldset>
      </form>

      <div className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
        <p>
          Do not have an account?
        </p>

        <Link
          to={registrationPath}
          className={`mt-1 inline-block font-bold ${colours.action}`}
        >
          {registrationLabel}
        </Link>
      </div>

      <div className="mt-4 text-center">
        <Link
          to="/"
          className="text-sm font-semibold text-slate-600 transition hover:text-slate-950"
        >
          ← Return to homepage
        </Link>
      </div>
    </>
  );
}