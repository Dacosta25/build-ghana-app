import {
  useRef,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function AdminLogin() {
  const navigate = useNavigate();
  const errorRef = useRef(null);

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

  const clearFieldError = (
    fieldName
  ) => {
    setFieldErrors((current) => {
      if (!current[fieldName]) {
        return current;
      }

      const updatedErrors = {
        ...current,
      };

      delete updatedErrors[
        fieldName
      ];

      return updatedErrors;
    });
  };

  const displayError = (
    message,
    newFieldErrors = {}
  ) => {
    setError(message);

    setFieldErrors(
      newFieldErrors
    );

    window.setTimeout(() => {
      errorRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 0);
  };

  const handleEmailChange = (
    event
  ) => {
    setEmail(
      event.target.value
    );

    setError("");
    clearFieldError("email");
  };

  const handlePasswordChange = (
    event
  ) => {
    /*
     * Do not trim passwords because spaces may be
     * intentional parts of the password.
     */
    setPassword(
      event.target.value
    );

    setError("");
    clearFieldError("password");
  };

  const validateForm = () => {
    const errors = {};

    const cleanEmail =
      email
        .trim()
        .toLowerCase();

    if (!cleanEmail) {
      errors.email =
        "Administrator email is required.";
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
      displayError(
        Object.values(errors)[0],
        errors
      );

      return;
    }

    try {
      setLoading(true);
      setFieldErrors({});

      /*
       * Remove any expired administrator session
       * before starting a new authentication attempt.
       */
      localStorage.removeItem(
        "adminToken"
      );

      localStorage.removeItem(
        "admin"
      );

      const response = await fetch(
        `${API_URL}/admin/auth/login`,
        {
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
        }
      );

      let data = {};

      try {
        data =
          await response.json();
      } catch {
        data = {};
      }

      if (!response.ok) {
        if (
          response.status === 429
        ) {
          throw new Error(
            data.message ||
              "Too many sign-in attempts. Please wait before trying again."
          );
        }

        throw new Error(
          data.message ||
            "Invalid email address or password."
        );
      }

      if (
        typeof data.token !==
          "string" ||
        !data.token
      ) {
        throw new Error(
          "The server did not return an administrator token."
        );
      }

      if (
        !data.admin?._id ||
        data.admin?.role !==
          "admin"
      ) {
        throw new Error(
          "Administrator access could not be verified."
        );
      }

      localStorage.setItem(
        "adminToken",
        data.token
      );

      localStorage.setItem(
        "admin",
        JSON.stringify(
          data.admin
        )
      );

      navigate(
        "/admin",
        {
          replace: true,
        }
      );
    } catch (requestError) {
      console.error(
        "Admin login error:",
        requestError
      );

      localStorage.removeItem(
        "adminToken"
      );

      localStorage.removeItem(
        "admin"
      );

      displayError(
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
        : "border-slate-300 focus:border-blue-600 focus:ring-4 focus:ring-blue-100"
    }`;

  return (
    <main className="min-h-screen bg-slate-950">
      <div className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-blue-950 to-blue-800" />

          <div
            aria-hidden="true"
            className="absolute -left-28 top-16 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute -bottom-24 right-10 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)",

              backgroundSize:
                "48px 48px",
            }}
          />

          <div className="relative z-10 p-10 xl:p-14">
            <Link
              to="/"
              className="inline-flex items-center gap-3 text-white"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400 text-xl font-black text-slate-950 shadow-lg shadow-amber-400/20">
                G
              </span>

              <span>
                <span className="block text-xl font-bold">
                  GoBuild Ghana
                </span>

                <span className="block text-xs uppercase tracking-[0.22em] text-blue-200">
                  Administration
                </span>
              </span>
            </Link>
          </div>

          <div className="relative z-10 max-w-2xl px-10 pb-16 xl:px-14 xl:pb-20">
            <span className="inline-flex items-center rounded-full border border-blue-300/30 bg-blue-400/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.18em] text-blue-100">
              Protected administration portal
            </span>

            <h1 className="mt-7 text-4xl font-black leading-tight text-white xl:text-5xl">
              Manage projects with clarity,
              security and accountability.
            </h1>

            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
              Review registrations, monitor
              payments, manage construction
              projects and respond to live
              support enquiries from one secure
              dashboard.
            </p>

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              <Feature
                title="Project oversight"
                description="Track construction progress, project records and client updates."
              />

              <Feature
                title="Verified registrations"
                description="Review diaspora clients and construction professional applications."
              />

              <Feature
                title="Live support"
                description="Respond to website enquiries and manage active conversations."
              />

              <Feature
                title="Payment monitoring"
                description="Review membership and verification payment status."
              />
            </div>
          </div>

          <div className="relative z-10 border-t border-white/10 px-10 py-5 text-xs text-slate-400 xl:px-14">
            Access is restricted to authorised
            GoBuild Ghana administrators.
          </div>
        </section>

        <section className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <Link
                to="/"
                className="inline-flex items-center gap-3"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400 text-lg font-black text-slate-950">
                  G
                </span>

                <span>
                  <span className="block font-bold text-slate-950">
                    GoBuild Ghana
                  </span>

                  <span className="block text-xs uppercase tracking-wider text-slate-500">
                    Admin portal
                  </span>
                </span>
              </Link>

              <Link
                to="/"
                className="text-sm font-semibold text-slate-600 hover:text-slate-950"
              >
                Home
              </Link>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
              <div>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white shadow-lg shadow-slate-950/20">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="h-6 w-6"
                  >
                    <path
                      d="M12 14.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />

                    <path
                      d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06-2.12 2.12-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.55V20h-3v-.08a1.7 1.7 0 0 0-1.03-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06-2.12-2.12.06-.06A1.7 1.7 0 0 0 7.04 15a1.7 1.7 0 0 0-1.55-1.03H5.4v-3h.09A1.7 1.7 0 0 0 7.04 9.94a1.7 1.7 0 0 0-.34-1.87l-.06-.06 2.12-2.12.06.06a1.7 1.7 0 0 0 1.87.34A1.7 1.7 0 0 0 11.72 4.7V4.6h3v.09a1.7 1.7 0 0 0 1.03 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06 2.12 2.12-.06.06a1.7 1.7 0 0 0-.34 1.87 1.7 1.7 0 0 0 1.55 1.03h.09v3h-.09A1.7 1.7 0 0 0 19.4 15Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>

                <h2 className="mt-6 text-3xl font-black tracking-tight text-slate-950">
                  Administrator sign-in
                </h2>

                <p className="mt-2 leading-6 text-slate-500">
                  Enter your authorised credentials
                  to access the GoBuild Ghana
                  administration dashboard.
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
                          Administrator sign-in failed
                        </p>

                        <p className="mt-1 text-sm leading-5">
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
                      htmlFor="adminEmail"
                      className="mb-2 block text-sm font-bold text-slate-800"
                    >
                      Administrator email
                    </label>

                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-5 w-5"
                        >
                          <path
                            d="M4 6.5h16v11H4v-11Z"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinejoin="round"
                          />

                          <path
                            d="m5 7.5 7 5 7-5"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </span>

                      <input
                        id="adminEmail"
                        name="email"
                        type="email"
                        value={email}
                        onChange={
                          handleEmailChange
                        }
                        required
                        maxLength={150}
                        autoComplete="email"
                        inputMode="email"
                        spellCheck={false}
                        placeholder="admin@gobuildghana.com"
                        aria-invalid={
                          Boolean(
                            fieldErrors.email
                          )
                        }
                        aria-describedby={
                          fieldErrors.email
                            ? "admin-email-error"
                            : undefined
                        }
                        className={`${inputClass(
                          "email"
                        )} pl-12`}
                      />
                    </div>

                    {fieldErrors.email && (
                      <p
                        id="admin-email-error"
                        className="mt-1.5 text-sm text-red-600"
                      >
                        {
                          fieldErrors.email
                        }
                      </p>
                    )}
                  </div>

                  <div className="mt-5">
                    <label
                      htmlFor="adminPassword"
                      className="mb-2 block text-sm font-bold text-slate-800"
                    >
                      Password
                    </label>

                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          className="h-5 w-5"
                        >
                          <rect
                            x="5"
                            y="10"
                            width="14"
                            height="10"
                            rx="2"
                            stroke="currentColor"
                            strokeWidth="1.7"
                          />

                          <path
                            d="M8 10V7a4 4 0 0 1 8 0v3"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                          />
                        </svg>
                      </span>

                      <input
                        id="adminPassword"
                        name="password"
                        type={
                          showPassword
                            ? "text"
                            : "password"
                        }
                        value={password}
                        onChange={
                          handlePasswordChange
                        }
                        required
                        maxLength={128}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        aria-invalid={
                          Boolean(
                            fieldErrors.password
                          )
                        }
                        aria-describedby={
                          fieldErrors.password
                            ? "admin-password-error"
                            : undefined
                        }
                        className={`${inputClass(
                          "password"
                        )} px-12 pr-20`}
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
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-sm font-bold text-blue-700 transition hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-200"
                      >
                        {showPassword
                          ? "Hide"
                          : "Show"}
                      </button>
                    </div>

                    {fieldErrors.password && (
                      <p
                        id="admin-password-error"
                        className="mt-1.5 text-sm text-red-600"
                      >
                        {
                          fieldErrors.password
                        }
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3.5 font-bold text-white shadow-lg shadow-slate-950/20 transition hover:bg-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-slate-400 disabled:shadow-none"
                  >
                    {loading && (
                      <span
                        aria-hidden="true"
                        className="h-5 w-5 animate-spin rounded-full border-2 border-white/30 border-t-white"
                      />
                    )}

                    {loading
                      ? "Verifying access..."
                      : "Access admin dashboard"}
                  </button>
                </fieldset>
              </form>

              <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-amber-100 text-sm font-black text-amber-700"
                  >
                    i
                  </span>

                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      Authorised access only
                    </p>

                    <p className="mt-1 text-xs leading-5 text-amber-800">
                      Administrative activity may be
                      logged for security and
                      accountability. Do not share
                      administrator credentials.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 text-center">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950"
                >
                  <span aria-hidden="true">
                    ←
                  </span>

                  Return to public website
                </Link>
              </div>
            </div>

            <p className="mt-6 text-center text-xs text-slate-500">
              GoBuild Ghana secure administration
              portal
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function Feature({
  title,
  description,
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="mt-1 flex h-6 w-6 flex-none items-center justify-center rounded-full bg-amber-400 text-xs font-black text-slate-950"
        >
          ✓
        </span>

        <div>
          <h2 className="font-bold text-white">
            {title}
          </h2>

          <p className="mt-1 text-sm leading-5 text-slate-300">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}