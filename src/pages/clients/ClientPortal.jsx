import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const SERVER_URL =
  API_URL.replace(/\/api\/?$/, "");

const PAYMENT_DETAILS = {
  registrationFee:
    Number(
      import.meta.env
        .VITE_REGISTRATION_FEE
    ) || 1000,

  bank: {
    bankName:
      import.meta.env
        .VITE_PAYMENT_BANK_NAME ||
      "Prudential Bank Limited",

    accountName:
      import.meta.env
        .VITE_PAYMENT_BANK_ACCOUNT_NAME ||
      "  Emmanuel Atta Wonder",

    accountNumber:
      import.meta.env
        .VITE_PAYMENT_BANK_ACCOUNT_NUMBER ||
      "0250121535014",

    branch:
      import.meta.env
        .VITE_PAYMENT_BANK_BRANCH ||
      "Kumasi, Atonsu",

    swiftCode:
      import.meta.env
        .VITE_PAYMENT_BANK_SWIFT ||
      "AWAITING CONFIGURATION",
  },

  mobileMoney: {
    provider:
      import.meta.env
        .VITE_PAYMENT_MOMO_PROVIDER ||
      "MTN Mobile Money",

    accountName:
      import.meta.env
        .VITE_PAYMENT_MOMO_ACCOUNT_NAME ||
      "  Emmanuel Atta Wonder",

    number:
      import.meta.env
        .VITE_PAYMENT_MOMO_NUMBER ||
      "+233249751733",
  },
};

const getStoredClient = () => {
  try {
    const storedClient =
      localStorage.getItem("client");

    return storedClient
      ? JSON.parse(storedClient)
      : null;
  } catch {
    return null;
  }
};

const normaliseProjects = (data) => {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.projects)) {
    return data.projects;
  }

  return [];
};

const clampProgress = (value) =>
  Math.min(
    Math.max(
      Number(value) || 0,
      0
    ),
    100
  );

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const getImageUrl = (photo) => {
  if (!photo) {
    return "";
  }

  if (
    photo.startsWith("http://") ||
    photo.startsWith("https://")
  ) {
    return photo;
  }

  return `${SERVER_URL}${
    photo.startsWith("/")
      ? photo
      : `/${photo}`
  }`;
};

const getStatusStyles = (status) => {
  const cleanStatus = String(
    status || "Not Started"
  ).toLowerCase();

  if (
    cleanStatus.includes("complete") ||
    cleanStatus === "approved" ||
    cleanStatus === "paid"
  ) {
    return {
      badge:
        "border-emerald-200 bg-emerald-50 text-emerald-700",
      dot: "bg-emerald-500",
    };
  }

  if (
    cleanStatus.includes("progress") ||
    cleanStatus.includes("active")
  ) {
    return {
      badge:
        "border-blue-200 bg-blue-50 text-blue-700",
      dot: "bg-blue-500",
    };
  }

  if (
    cleanStatus.includes("pending") ||
    cleanStatus.includes("hold") ||
    cleanStatus.includes("unpaid")
  ) {
    return {
      badge:
        "border-amber-200 bg-amber-50 text-amber-700",
      dot: "bg-amber-500",
    };
  }

  if (
    cleanStatus.includes("reject") ||
    cleanStatus.includes("cancel") ||
    cleanStatus.includes("failed") ||
    cleanStatus.includes("suspend")
  ) {
    return {
      badge:
        "border-red-200 bg-red-50 text-red-700",
      dot: "bg-red-500",
    };
  }

  return {
    badge:
      "border-slate-200 bg-slate-50 text-slate-700",
    dot: "bg-slate-400",
  };
};

export default function ClientPortal() {
  const navigate = useNavigate();

  const [client] = useState(
    getStoredClient
  );

  const [projects, setProjects] =
    useState([]);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [
    projectAccessRestricted,
    setProjectAccessRestricted,
  ] = useState(false);

  const [
    copiedPaymentField,
    setCopiedPaymentField,
  ] = useState("");

  const [
    mobileMenuOpen,
    setMobileMenuOpen,
  ] = useState(false);

  const [refreshKey, setRefreshKey] =
    useState(0);

  const accountStatus =
    client?.status || "Pending";

  const paymentStatus =
    client?.paymentStatus || "Unpaid";

  const accountApproved =
    accountStatus === "Approved";

  const paymentConfirmed =
    client?.feePaid === true ||
    paymentStatus === "Paid";

  const registrationFee =
    Number(client?.registrationFee) ||
    PAYMENT_DETAILS.registrationFee;

  useEffect(() => {
    const controller =
      new AbortController();

    const fetchProjects = async () => {
      try {
        setLoading(true);
        setError("");

        const token =
          localStorage.getItem("token");

        if (!token) {
          navigate("/login", {
            replace: true,
          });

          return;
        }

        const response = await fetch(
          `${API_URL}/projects/client/my-projects`,
          {
            headers: {
              Authorization:
                `Bearer ${token}`,

              Accept:
                "application/json",
            },

            signal:
              controller.signal,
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
          if (response.status === 401) {
            clearClientSession();

            navigate("/login", {
              replace: true,
            });

            return;
          }

          if (response.status === 403) {
            setProjects([]);

            setProjectAccessRestricted(
              true
            );

            setError("");

            return;
          }

          throw new Error(
            data.message ||
              "Unable to retrieve your projects."
          );
        }

        setProjectAccessRestricted(false);

        setProjects(
          normaliseProjects(data)
        );
      } catch (requestError) {
        if (
          requestError.name ===
          "AbortError"
        ) {
          return;
        }

        console.error(
          "Client projects error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to load your dashboard."
        );
      } finally {
        if (
          !controller.signal.aborted
        ) {
          setLoading(false);
        }
      }
    };

    void fetchProjects();

    return () => {
      controller.abort();
    };
  }, [
    navigate,
    refreshKey,
  ]);

  const dashboardStats =
    useMemo(() => {
      const totalProjects =
        projects.length;

      const completedProjects =
        projects.filter((project) => {
          const status = String(
            project.projectStatus || ""
          ).toLowerCase();

          return (
            status.includes("complete") ||
            clampProgress(
              project.progress
            ) === 100
          );
        }).length;

      const activeProjects =
        projects.filter((project) => {
          const progress =
            clampProgress(
              project.progress
            );

          return (
            progress > 0 &&
            progress < 100
          );
        }).length;

      const totalWorkers =
        projects.reduce(
          (count, project) =>
            count +
            (
              Array.isArray(
                project.assignedWorkers
              )
                ? project
                    .assignedWorkers
                    .length
                : 0
            ),
          0
        );

      const averageProgress =
        totalProjects > 0
          ? Math.round(
              projects.reduce(
                (total, project) =>
                  total +
                  clampProgress(
                    project.progress
                  ),
                0
              ) / totalProjects
            )
          : 0;

      return {
        totalProjects,
        completedProjects,
        activeProjects,
        totalWorkers,
        averageProgress,
      };
    }, [projects]);

  const copyPaymentDetail = async (
    fieldName,
    value
  ) => {
    try {
      if (
        navigator.clipboard &&
        window.isSecureContext
      ) {
        await navigator.clipboard.writeText(
          String(value)
        );
      } else {
        const temporaryInput =
          document.createElement(
            "textarea"
          );

        temporaryInput.value =
          String(value);

        temporaryInput.style.position =
          "fixed";

        temporaryInput.style.opacity =
          "0";

        document.body.appendChild(
          temporaryInput
        );

        temporaryInput.focus();
        temporaryInput.select();

        document.execCommand("copy");

        temporaryInput.remove();
      }

      setCopiedPaymentField(
        fieldName
      );

      window.setTimeout(() => {
        setCopiedPaymentField("");
      }, 2000);
    } catch (copyError) {
      console.error(
        "Copy payment detail error:",
        copyError
      );

      setError(
        "The payment detail could not be copied. Please copy it manually."
      );
    }
  };

  const handleLogout = () => {
    clearClientSession();

    navigate("/login", {
      replace: true,
    });
  };

  const refreshProjects = () => {
    setRefreshKey(
      (current) => current + 1
    );
  };

  const clientName =
    client?.fullName || "Client";

  const firstName =
    clientName
      .trim()
      .split(/\s+/)[0] ||
    "Client";

  const clientInitial =
    firstName
      .charAt(0)
      .toUpperCase() ||
    "C";

  const paymentReference =
    client?._id ||
    client?.email ||
    clientName;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col bg-slate-950 text-white lg:flex">
        <div className="border-b border-white/10 px-6 py-6">
          <Link
            to="/"
            className="flex items-center gap-3"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400 text-lg font-black text-slate-950">
              G
            </span>

            <span>
              <span className="block font-bold">
                GoBuild Ghana
              </span>

              <span className="block text-xs uppercase tracking-[0.18em] text-slate-400">
                Client Portal
              </span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-2 px-4 py-6">
          <SidebarLink
            to="/client"
            icon="⌂"
            label="Dashboard"
            active
          />

          <SidebarLink
            to="/client"
            icon="▣"
            label="My Projects"
          />

          <div className="mt-8 px-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
            Account
          </div>

          <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold">
                {clientInitial}
              </span>

              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {clientName}
                </p>

                <p className="truncate text-xs text-slate-400">
                  {client?.email ||
                    "Client account"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs text-slate-400">
                Account status
              </span>

              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  accountApproved
                    ? "bg-emerald-400/10 text-emerald-300"
                    : "bg-amber-400/10 text-amber-300"
                }`}
              >
                {accountStatus}
              </span>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs text-slate-400">
                Payment
              </span>

              <span
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  paymentConfirmed
                    ? "bg-emerald-400/10 text-emerald-300"
                    : "bg-amber-400/10 text-amber-300"
                }`}
              >
                {paymentStatus}
              </span>
            </div>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-bold text-slate-300 transition hover:border-red-400/30 hover:bg-red-500/10 hover:text-red-300"
          >
            <span aria-hidden="true">
              ↪
            </span>

            Sign out
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() =>
              setMobileMenuOpen(false)
            }
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />

          <aside className="relative flex h-full w-[min(85vw,320px)] flex-col bg-slate-950 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 p-5">
              <Link
                to="/"
                className="flex items-center gap-3"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 font-black text-slate-950">
                  G
                </span>

                <span className="font-bold">
                  GoBuild Ghana
                </span>
              </Link>

              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
                aria-label="Close navigation"
                className="rounded-lg p-2 text-slate-300 hover:bg-white/10"
              >
                ✕
              </button>
            </div>

            <nav className="flex-1 space-y-2 p-4">
              <SidebarLink
                to="/client"
                icon="⌂"
                label="Dashboard"
                active
                onClick={() =>
                  setMobileMenuOpen(
                    false
                  )
                }
              />

              <SidebarLink
                to="/client"
                icon="▣"
                label="My Projects"
                onClick={() =>
                  setMobileMenuOpen(
                    false
                  )
                }
              />
            </nav>

            <div className="border-t border-white/10 p-4">
              <div className="mb-4 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold">
                  {clientInitial}
                </span>

                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {clientName}
                  </p>

                  <p className="truncate text-xs text-slate-400">
                    {client?.email ||
                      "Client account"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white"
              >
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
          <div className="flex h-20 items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(true)
                }
                aria-label="Open navigation"
                className="rounded-xl border border-slate-200 p-2.5 text-slate-700 lg:hidden"
              >
                ☰
              </button>

              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
                  Client dashboard
                </p>

                <h1 className="text-lg font-black text-slate-950 sm:text-xl">
                  Welcome, {firstName}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={refreshProjects}
                disabled={loading}
                className="hidden rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:inline-flex"
              >
                {loading
                  ? "Refreshing..."
                  : "Refresh"}
              </button>

              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 font-bold text-white">
                {clientInitial}
              </div>
            </div>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {!paymentConfirmed && (
            <RegistrationPaymentPanel
              clientName={clientName}
              accountStatus={
                accountStatus
              }
              paymentStatus={
                paymentStatus
              }
              registrationFee={
                registrationFee
              }
              paymentReference={
                paymentReference
              }
              copiedPaymentField={
                copiedPaymentField
              }
              onCopy={
                copyPaymentDetail
              }
            />
          )}

          {!accountApproved && (
            <PendingApprovalNotice
              projectAccessRestricted={
                projectAccessRestricted
              }
            />
          )}

          {paymentConfirmed && (
            <section className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="font-black text-emerald-900">
                Registration payment confirmed
              </p>

              <p className="mt-1 text-sm leading-6 text-emerald-700">
                Your registration payment
                has been marked as paid.
              </p>
            </section>
          )}

          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 px-6 py-8 text-white shadow-xl sm:px-8">
            <div
              aria-hidden="true"
              className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-blue-400/20 blur-3xl"
            />

            <div
              aria-hidden="true"
              className="absolute -bottom-28 left-1/3 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl"
            />

            <div className="relative z-10 grid gap-8 xl:grid-cols-[1fr_auto] xl:items-center">
              <div>
                <span className="inline-flex rounded-full border border-blue-300/30 bg-blue-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
                  Project overview
                </span>

                <h2 className="mt-5 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">
                  Your construction journey,
                  clearly organised.
                </h2>

                <p className="mt-4 max-w-2xl leading-7 text-slate-300">
                  Follow project progress,
                  review site photographs and
                  stay informed about every
                  stage of your build.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
                <p className="text-sm text-slate-300">
                  Overall progress
                </p>

                <div className="mt-2 flex items-end gap-2">
                  <span className="text-4xl font-black">
                    {
                      dashboardStats.averageProgress
                    }
                    %
                  </span>

                  <span className="pb-1 text-sm text-slate-300">
                    average
                  </span>
                </div>

                <div className="mt-4 h-2.5 w-56 max-w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-amber-400 transition-all duration-500"
                    style={{
                      width: `${dashboardStats.averageProgress}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </section>

          <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total projects"
              value={
                dashboardStats.totalProjects
              }
              icon="▣"
              colour="blue"
            />

            <StatCard
              label="Active projects"
              value={
                dashboardStats.activeProjects
              }
              icon="◉"
              colour="amber"
            />

            <StatCard
              label="Completed"
              value={
                dashboardStats.completedProjects
              }
              icon="✓"
              colour="green"
            />

            <StatCard
              label="Assigned workers"
              value={
                dashboardStats.totalWorkers
              }
              icon="♟"
              colour="purple"
            />
          </section>

          <section className="mt-8">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
                  Construction projects
                </p>

                <h2 className="mt-1 text-2xl font-black text-slate-950">
                  My Projects
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Review progress, workers
                  and project photographs.
                </p>
              </div>

              <button
                type="button"
                onClick={refreshProjects}
                disabled={loading}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50 sm:hidden"
              >
                Refresh projects
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex flex-col gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-bold">
                    Projects could not be
                    loaded
                  </p>

                  <p className="mt-1 text-sm">
                    {error}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={refreshProjects}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-bold text-white"
                >
                  Try again
                </button>
              </div>
            )}

            {loading ? (
              <div className="mt-5 grid gap-6 xl:grid-cols-2">
                {[1, 2].map((item) => (
                  <ProjectSkeleton
                    key={item}
                  />
                ))}
              </div>
            ) : !error &&
              projects.length > 0 ? (
              <div className="mt-5 grid gap-6 xl:grid-cols-2">
                {projects.map(
                  (project) => (
                    <ProjectCard
                      key={project._id}
                      project={project}
                    />
                  )
                )}
              </div>
            ) : !error ? (
              <EmptyProjects
                pendingApproval={
                  !accountApproved
                }
              />
            ) : null}
          </section>
        </main>
      </div>
    </div>
  );
}

function RegistrationPaymentPanel({
  clientName,
  accountStatus,
  paymentStatus,
  registrationFee,
  paymentReference,
  copiedPaymentField,
  onCopy,
}) {
  const { bank, mobileMoney } =
    PAYMENT_DETAILS;

  return (
    <section className="mb-6 overflow-hidden rounded-3xl border border-emerald-200 bg-white shadow-sm">
      <div className="bg-gradient-to-r from-emerald-700 to-emerald-600 px-5 py-6 text-white sm:px-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-100">
              Registration successful
            </p>

            <h2 className="mt-2 text-2xl font-black sm:text-3xl">
              Complete your registration
              payment
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50">
              Welcome, {clientName}. Use
              either the bank or Mobile Money
              details below. Keep your
              transaction reference so the
              administration team can verify
              your payment.
            </p>
          </div>

          <div className="min-w-fit rounded-2xl border border-white/20 bg-white/10 px-5 py-4 backdrop-blur">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
              Registration fee
            </p>

            <p className="mt-1 text-3xl font-black">
              {formatCurrency(
                registrationFee
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap gap-2">
          <StatusBadge
            label={`Account: ${accountStatus}`}
            status={accountStatus}
          />

          <StatusBadge
            label={`Payment: ${paymentStatus}`}
            status={paymentStatus}
          />
        </div>

        {paymentStatus === "Pending" && (
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="font-black text-amber-900">
              Payment awaiting review
            </p>

            <p className="mt-1 text-sm leading-6 text-amber-800">
              Your payment information has
              been submitted and is waiting
              for administrator confirmation.
            </p>
          </div>
        )}

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          <PaymentMethodCard
            icon="🏦"
            title="Bank transfer"
            description="Transfer the registration fee to the official GoBuild Ghana bank account."
          >
            <CopyablePaymentRow
              label="Bank"
              value={bank.bankName}
              copied={
                copiedPaymentField ===
                "bankName"
              }
              onCopy={() =>
                onCopy(
                  "bankName",
                  bank.bankName
                )
              }
            />

            <CopyablePaymentRow
              label="Account name"
              value={bank.accountName}
              copied={
                copiedPaymentField ===
                "bankAccountName"
              }
              onCopy={() =>
                onCopy(
                  "bankAccountName",
                  bank.accountName
                )
              }
            />

            <CopyablePaymentRow
              label="Account number"
              value={bank.accountNumber}
              copied={
                copiedPaymentField ===
                "bankAccountNumber"
              }
              onCopy={() =>
                onCopy(
                  "bankAccountNumber",
                  bank.accountNumber
                )
              }
            />

            <CopyablePaymentRow
              label="Branch"
              value={bank.branch}
              copied={
                copiedPaymentField ===
                "bankBranch"
              }
              onCopy={() =>
                onCopy(
                  "bankBranch",
                  bank.branch
                )
              }
            />

            <CopyablePaymentRow
              label="SWIFT code"
              value={bank.swiftCode}
              copied={
                copiedPaymentField ===
                "swiftCode"
              }
              onCopy={() =>
                onCopy(
                  "swiftCode",
                  bank.swiftCode
                )
              }
            />
          </PaymentMethodCard>

          <PaymentMethodCard
            icon="📱"
            title="Mobile Money"
            description="Send the registration fee to the official GoBuild Ghana Mobile Money account."
          >
            <CopyablePaymentRow
              label="Provider"
              value={
                mobileMoney.provider
              }
              copied={
                copiedPaymentField ===
                "momoProvider"
              }
              onCopy={() =>
                onCopy(
                  "momoProvider",
                  mobileMoney.provider
                )
              }
            />

            <CopyablePaymentRow
              label="Account name"
              value={
                mobileMoney.accountName
              }
              copied={
                copiedPaymentField ===
                "momoAccountName"
              }
              onCopy={() =>
                onCopy(
                  "momoAccountName",
                  mobileMoney.accountName
                )
              }
            />

            <CopyablePaymentRow
              label="Mobile Money number"
              value={mobileMoney.number}
              copied={
                copiedPaymentField ===
                "momoNumber"
              }
              onCopy={() =>
                onCopy(
                  "momoNumber",
                  mobileMoney.number
                )
              }
            />
          </PaymentMethodCard>
        </div>

        <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <p className="font-black text-blue-950">
            Payment reference
          </p>

          <p className="mt-1 text-sm leading-6 text-blue-800">
            Use this reference when making
            the transfer so the payment can
            be matched correctly.
          </p>

          <div className="mt-3 flex flex-col gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="break-all font-black text-slate-950">
              {paymentReference}
            </p>

            <button
              type="button"
              onClick={() =>
                onCopy(
                  "paymentReference",
                  paymentReference
                )
              }
              className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700"
            >
              {copiedPaymentField ===
              "paymentReference"
                ? "Copied"
                : "Copy reference"}
            </button>
          </div>
        </div>

        <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4">
          <p className="font-black text-red-800">
            Check before transferring
          </p>

          <p className="mt-1 text-sm leading-6 text-red-700">
            Confirm that the recipient name
            matches GoBuild Ghana. Keep the
            bank or Mobile Money transaction
            reference because you will need it
            when requesting payment approval.
          </p>
        </div>
      </div>
    </section>
  );
}

function PendingApprovalNotice({
  projectAccessRestricted,
}) {
  return (
    <section className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-amber-100 text-xl"
        >
          ⏳
        </span>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
            Account pending approval
          </p>

          <h2 className="mt-1 text-xl font-black text-amber-950">
            Your registration has been
            received
          </h2>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-amber-800">
            You can view the payment details
            and complete the registration
            payment now. Projects and
            approved-only services will
            become available after the
            administration team reviews your
            account.
          </p>

          {projectAccessRestricted && (
            <p className="mt-3 rounded-xl bg-white/70 px-4 py-3 text-sm font-semibold text-amber-900">
              Project access is currently
              restricted while your account
              is awaiting approval.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function PaymentMethodCard({
  icon,
  title,
  description,
  children,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-white text-xl shadow-sm"
        >
          {icon}
        </span>

        <div>
          <h3 className="font-black text-slate-950">
            {title}
          </h3>

          <p className="mt-1 text-sm leading-6 text-slate-500">
            {description}
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        {children}
      </div>
    </article>
  );
}

function CopyablePaymentRow({
  label,
  value,
  copied,
  onCopy,
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {label}
        </p>

        <p className="mt-1 break-all font-black text-slate-900">
          {value}
        </p>
      </div>

      <button
        type="button"
        onClick={onCopy}
        className="shrink-0 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 transition hover:border-blue-300 hover:text-blue-700"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function StatusBadge({
  label,
  status,
}) {
  const styles =
    getStatusStyles(status);

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${styles.badge}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${styles.dot}`}
      />

      {label}
    </span>
  );
}

function SidebarLink({
  to,
  icon,
  label,
  active = false,
  onClick,
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-bold transition ${
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30"
          : "text-slate-400 hover:bg-white/5 hover:text-white"
      }`}
    >
      <span
        aria-hidden="true"
        className="flex h-7 w-7 items-center justify-center text-lg"
      >
        {icon}
      </span>

      {label}
    </Link>
  );
}

function StatCard({
  label,
  value,
  icon,
  colour,
}) {
  const colourStyles = {
    blue:
      "bg-blue-50 text-blue-700",

    amber:
      "bg-amber-50 text-amber-700",

    green:
      "bg-emerald-50 text-emerald-700",

    purple:
      "bg-purple-50 text-purple-700",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-2 text-3xl font-black text-slate-950">
            {value}
          </p>
        </div>

        <span
          aria-hidden="true"
          className={`flex h-11 w-11 items-center justify-center rounded-xl text-lg font-black ${
            colourStyles[colour] ||
            colourStyles.blue
          }`}
        >
          {icon}
        </span>
      </div>
    </article>
  );
}

function ProjectCard({ project }) {
  const progress =
    clampProgress(
      project.progress
    );

  const status =
    project.projectStatus ||
    "Not Started";

  const statusStyles =
    getStatusStyles(status);

  const workersCount =
    Array.isArray(
      project.assignedWorkers
    )
      ? project.assignedWorkers.length
      : 0;

  const photos =
    Array.isArray(
      project.projectPhotos
    )
      ? project.projectPhotos
      : [];

  const coverPhoto =
    photos[0]
      ? getImageUrl(photos[0])
      : "";

  return (
    <article className="group overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl">
      <div className="relative h-52 overflow-hidden bg-gradient-to-br from-slate-900 to-blue-900">
        {coverPhoto ? (
          <img
            src={coverPhoto}
            alt={`${project.projectName || "Construction project"} cover`}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <div className="text-center text-white">
              <span
                aria-hidden="true"
                className="text-4xl"
              >
                🏗
              </span>

              <p className="mt-2 text-sm text-slate-300">
                Project image not
                available
              </p>
            </div>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent" />

        <span
          className={`absolute left-4 top-4 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${statusStyles.badge}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${statusStyles.dot}`}
          />

          {status}
        </span>

        {photos.length > 0 && (
          <span className="absolute bottom-4 right-4 rounded-full bg-slate-950/70 px-3 py-1.5 text-xs font-bold text-white backdrop-blur">
            {photos.length}{" "}
            {photos.length === 1
              ? "photo"
              : "photos"}
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="truncate text-xl font-black text-slate-950">
              {project.projectName ||
                "Construction Project"}
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              {project.location ||
                project.projectLocation ||
                "Location not specified"}
            </p>
          </div>

          <span className="flex h-11 min-w-11 items-center justify-center rounded-xl bg-blue-50 px-2 text-sm font-black text-blue-700">
            {progress}%
          </span>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs font-bold">
            <span className="text-slate-500">
              Project progress
            </span>

            <span className="text-blue-700">
              {progress}% complete
            </span>
          </div>

          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
              style={{
                width: `${progress}%`,
              }}
            />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">
              Assigned workers
            </p>

            <p className="mt-1 text-lg font-black text-slate-900">
              {workersCount}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-medium text-slate-500">
              Site photos
            </p>

            <p className="mt-1 text-lg font-black text-slate-900">
              {photos.length}
            </p>
          </div>
        </div>

        {photos.length > 1 && (
          <div className="mt-5 flex gap-2 overflow-hidden">
            {photos
              .slice(0, 4)
              .map(
                (photo, index) => (
                  <img
                    key={`${photo}-${index}`}
                    src={getImageUrl(
                      photo
                    )}
                    alt={`${project.projectName || "Project"} site update ${index + 1}`}
                    loading="lazy"
                    className="h-16 min-w-16 flex-1 rounded-xl object-cover"
                  />
                )
              )}
          </div>
        )}

        <Link
          to={`/client/project/${project._id}`}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 font-bold text-white transition hover:bg-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
        >
          View project details

          <span aria-hidden="true">
            →
          </span>
        </Link>
      </div>
    </article>
  );
}

function EmptyProjects({
  pendingApproval = false,
}) {
  return (
    <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span
        aria-hidden="true"
        className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-3xl"
      >
        {pendingApproval
          ? "⏳"
          : "🏗"}
      </span>

      <h3 className="mt-5 text-xl font-black text-slate-950">
        {pendingApproval
          ? "Account awaiting approval"
          : "No projects assigned yet"}
      </h3>

      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        {pendingApproval
          ? "Your registration and payment will be reviewed by the administration team. Approved projects will appear after your account has been activated."
          : "Your approved construction projects will appear here with progress, worker and site-photo updates."}
      </p>
    </div>
  );
}

function ProjectSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
      <div className="h-52 animate-pulse bg-slate-200" />

      <div className="space-y-4 p-6">
        <div className="h-6 w-2/3 animate-pulse rounded bg-slate-200" />

        <div className="h-4 w-1/3 animate-pulse rounded bg-slate-100" />

        <div className="h-2.5 animate-pulse rounded-full bg-slate-100" />

        <div className="grid grid-cols-2 gap-3">
          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />

          <div className="h-16 animate-pulse rounded-xl bg-slate-100" />
        </div>

        <div className="h-12 animate-pulse rounded-xl bg-slate-200" />
      </div>
    </div>
  );
}

function clearClientSession() {
  localStorage.removeItem("token");
  localStorage.removeItem("clientId");
  localStorage.removeItem("client");
}