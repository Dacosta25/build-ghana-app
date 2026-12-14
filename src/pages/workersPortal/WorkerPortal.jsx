import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const PAYMENT_DETAILS = {
  registrationFee:
    Number(
      import.meta.env
        .VITE_WORKER_REGISTRATION_FEE
    ) || 100,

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
      "Incoming",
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

const clampProgress = (value) =>
  Math.min(
    Math.max(Number(value) || 0, 0),
    100
  );

const normaliseProjects = (data) => {
  if (Array.isArray(data)) {
    return data;
  }

  if (Array.isArray(data?.projects)) {
    return data.projects;
  }

  return [];
};

const readStoredWorker = () => {
  try {
    const storedWorker =
      localStorage.getItem("worker");

    return storedWorker
      ? JSON.parse(storedWorker)
      : null;
  } catch {
    return null;
  }
};

const getWorkerToken = () =>
  localStorage.getItem("workerToken") ||
  localStorage.getItem("token");

const formatDate = (value) => {
  if (!value) {
    return "Not specified";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not specified";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      dateStyle: "medium",
    }
  ).format(date);
};

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const getAssignmentStyles = (
  status
) => {
  const cleanStatus = String(
    status || "Pending"
  ).toLowerCase();

  if (cleanStatus === "accepted") {
    return {
      badge:
        "border-emerald-200 bg-emerald-50 text-emerald-700",
      dot: "bg-emerald-500",
    };
  }

  if (cleanStatus === "rejected") {
    return {
      badge:
        "border-red-200 bg-red-50 text-red-700",
      dot: "bg-red-500",
    };
  }

  return {
    badge:
      "border-amber-200 bg-amber-50 text-amber-700",
    dot: "bg-amber-500",
  };
};

const getProjectStatusStyles = (
  status
) => {
  const cleanStatus = String(
    status || "Not Started"
  ).toLowerCase();

  if (
    cleanStatus.includes("complete")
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
    cleanStatus.includes("hold") ||
    cleanStatus.includes("delay")
  ) {
    return {
      badge:
        "border-orange-200 bg-orange-50 text-orange-700",
      dot: "bg-orange-500",
    };
  }

  return {
    badge:
      "border-slate-200 bg-slate-50 text-slate-700",
    dot: "bg-slate-400",
  };
};

export default function WorkerPortal() {
  const navigate = useNavigate();
  const location = useLocation();

  const [worker, setWorker] =
    useState(readStoredWorker);
  const [projects, setProjects] =
    useState([]);
  const [loading, setLoading] =
    useState(true);
  const [error, setError] =
    useState("");
  const [message, setMessage] =
    useState("");
  const [refreshing, setRefreshing] =
    useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] =
    useState(false);
  const [activeFilter, setActiveFilter] =
    useState("All");
  const [respondingProjectId, setRespondingProjectId] =
    useState("");
  const [confirmation, setConfirmation] =
    useState(null);
  const [assignmentAccessRestricted, setAssignmentAccessRestricted] =
    useState(false);
  const [copiedPaymentField, setCopiedPaymentField] =
    useState("");

  const clearWorkerSession =
    useCallback(() => {
      localStorage.removeItem(
        "workerToken"
      );
      localStorage.removeItem(
        "workerId"
      );
      localStorage.removeItem(
        "worker"
      );
      localStorage.removeItem(
        "token"
      );
    }, []);

  const handleExpiredSession =
    useCallback(() => {
      clearWorkerSession();
      navigate("/worker/login", {
        replace: true,
      });
    }, [
      clearWorkerSession,
      navigate,
    ]);

  const refreshWorker = useCallback(
    async (signal) => {
      const token = getWorkerToken();

      if (!token) {
        handleExpiredSession();
        return null;
      }

      const response = await fetch(
        `${API_URL}/workers/me`,
        {
          headers: {
            Authorization:
              `Bearer ${token}`,
            Accept:
              "application/json",
          },
          signal,
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (response.status === 401) {
        handleExpiredSession();
        return null;
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to retrieve your worker account."
        );
      }

      if (data.worker?._id) {
        setWorker(data.worker);

        localStorage.setItem(
          "worker",
          JSON.stringify(data.worker)
        );

        localStorage.setItem(
          "workerId",
          String(data.worker._id)
        );
      }

      return data.worker || null;
    },
    [handleExpiredSession]
  );

  const loadProjects = useCallback(
    async ({
      background = false,
      signal,
    } = {}) => {
      const workerToken =
        getWorkerToken();

      if (!workerToken) {
        handleExpiredSession();
        return;
      }

      try {
        if (background) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }

        setError("");

        await refreshWorker(signal);

        if (signal?.aborted) {
          return;
        }

        const response = await fetch(
          `${API_URL}/projects/worker/my-projects`,
          {
            method: "GET",
            headers: {
              Authorization:
                `Bearer ${workerToken}`,
              Accept:
                "application/json",
            },
            signal,
          }
        );

        let data = {};

        try {
          data = await response.json();
        } catch {
          data = {};
        }

        if (response.status === 401) {
          handleExpiredSession();
          return;
        }

        /*
         * Pending workers may receive 403 from the
         * approved-only projects endpoint. This is not
         * an expired session and must not log them out.
         */
        if (response.status === 403) {
          setProjects([]);
          setAssignmentAccessRestricted(
            true
          );
          setError("");
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message ||
              "Unable to load your assignments."
          );
        }

        setAssignmentAccessRestricted(
          false
        );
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
          "Worker portal loading error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to load your dashboard."
        );
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      handleExpiredSession,
      refreshWorker,
    ]
  );

  useEffect(() => {
    const controller =
      new AbortController();

    void loadProjects({
      signal: controller.signal,
    });

    return () => {
      controller.abort();
    };
  }, [loadProjects]);

  useEffect(() => {
    if (
      location.state
        ?.registrationComplete
    ) {
      setMessage(
        "Registration completed successfully. Please pay the GHS 100 verification fee while your account awaits approval."
      );

      navigate("/worker", {
        replace: true,
        state: null,
      });
    }
  }, [location.state, navigate]);

  const accountStatus =
    worker?.status || "Pending";
  const paymentStatus =
    worker?.paymentStatus ||
    "Unpaid";
  const accountApproved =
    accountStatus === "Approved";
  const paymentConfirmed =
    worker?.feePaid === true ||
    paymentStatus === "Paid";
  const registrationFee =
    Number(worker?.registrationFee) ||
    PAYMENT_DETAILS.registrationFee;
  const paymentReference =
    worker?._id ||
    worker?.email ||
    "Worker registration";

  const dashboardStats = useMemo(
    () => {
      const totalAssignments =
        projects.length;
      const accepted =
        projects.filter(
          (project) =>
            project.assignmentStatus ===
            "Accepted"
        ).length;
      const pending =
        projects.filter(
          (project) =>
            (project.assignmentStatus ||
              "Pending") === "Pending"
        ).length;
      const completed =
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
      const averageProgress =
        totalAssignments > 0
          ? Math.round(
              projects.reduce(
                (total, project) =>
                  total +
                  clampProgress(
                    project.progress
                  ),
                0
              ) / totalAssignments
            )
          : 0;

      return {
        totalAssignments,
        accepted,
        pending,
        completed,
        averageProgress,
      };
    },
    [projects]
  );

  const filteredProjects = useMemo(
    () => {
      if (activeFilter === "All") {
        return projects;
      }

      if (activeFilter === "Completed") {
        return projects.filter(
          (project) =>
            clampProgress(
              project.progress
            ) === 100 ||
            String(
              project.projectStatus || ""
            )
              .toLowerCase()
              .includes("complete")
        );
      }

      return projects.filter(
        (project) =>
          (project.assignmentStatus ||
            "Pending") === activeFilter
      );
    },
    [activeFilter, projects]
  );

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

  const respondToAssignment = async (
    projectId,
    status
  ) => {
    if (
      respondingProjectId ||
      !accountApproved
    ) {
      return;
    }

    const workerToken =
      getWorkerToken();

    if (!workerToken) {
      handleExpiredSession();
      return;
    }

    try {
      setRespondingProjectId(
        projectId
      );
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/projects/worker/project/${projectId}/respond`,
        {
          method: "PUT",
          headers: {
            "Content-Type":
              "application/json",
            Accept:
              "application/json",
            Authorization:
              `Bearer ${workerToken}`,
          },
          body: JSON.stringify({
            status,
          }),
        }
      );

      let data = {};

      try {
        data = await response.json();
      } catch {
        data = {};
      }

      if (response.status === 401) {
        handleExpiredSession();
        return;
      }

      if (response.status === 403) {
        setAssignmentAccessRestricted(
          true
        );
        setConfirmation(null);
        setError(
          data.message ||
            "Your account must be approved before responding to assignments."
        );
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message ||
            "Unable to update the assignment."
        );
      }

      setProjects((current) =>
        current.map((project) =>
          project._id === projectId
            ? {
                ...project,
                assignmentStatus:
                  status,
              }
            : project
        )
      );

      setConfirmation(null);
      setMessage(
        status === "Accepted"
          ? "Assignment accepted successfully."
          : "Assignment declined successfully."
      );
    } catch (requestError) {
      console.error(
        "Assignment response error:",
        requestError
      );

      setError(
        requestError.message ||
          "Unable to update the assignment."
      );
      setConfirmation(null);
    } finally {
      setRespondingProjectId("");
    }
  };

  const logout = () => {
    clearWorkerSession();
    navigate("/worker/login", {
      replace: true,
    });
  };

  const workerName =
    worker?.fullName || "Worker";
  const firstName =
    workerName.trim().split(/\s+/)[0] ||
    "Worker";
  const workerInitial =
    firstName.charAt(0).toUpperCase() ||
    "W";

  const profileFields = [
    worker?.fullName,
    worker?.email,
    worker?.phone,
    worker?.profession,
    worker?.region,
    worker?.city,
    worker?.bio,
  ];

  const profileCompletion = Math.round(
    (profileFields.filter(Boolean).length /
      profileFields.length) *
      100
  );

  if (loading) {
    return <WorkerPortalSkeleton />;
  }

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
                Worker Portal
              </span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-2 px-4 py-6">
          <SidebarLink
            to="/worker"
            icon="⌂"
            label="Dashboard"
            active
          />
          <SidebarLink
            to="/worker"
            icon="▣"
            label="My Assignments"
          />

          <div className="mt-8 px-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
            Worker profile
          </div>

          <div className="mt-3 rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-emerald-600 font-black">
                {workerInitial}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {workerName}
                </p>
                <p className="truncate text-xs text-slate-400">
                  {worker?.profession ||
                    "Construction professional"}
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-white/10 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Profile completion
                </span>
                <span className="font-bold text-emerald-300">
                  {profileCompletion}%
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-emerald-400"
                  style={{
                    width: `${profileCompletion}%`,
                  }}
                />
              </div>
            </div>

            <AccountRow
              label="Verification"
              value={accountStatus}
              confirmed={accountApproved}
            />
            <AccountRow
              label="Payment"
              value={paymentStatus}
              confirmed={paymentConfirmed}
            />
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={logout}
            className="w-full rounded-xl border border-white/10 px-4 py-3 text-sm font-bold text-slate-300 transition hover:bg-red-500/10 hover:text-red-300"
          >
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

          <aside className="relative flex h-full w-[min(85vw,320px)] flex-col bg-slate-950 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <Link
                to="/"
                className="font-black"
              >
                GoBuild Ghana
              </Link>
              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
              >
                ✕
              </button>
            </div>

            <nav className="mt-8 flex-1 space-y-2">
              <SidebarLink
                to="/worker"
                icon="⌂"
                label="Dashboard"
                active
                onClick={() =>
                  setMobileMenuOpen(false)
                }
              />
              <SidebarLink
                to="/worker"
                icon="▣"
                label="My Assignments"
                onClick={() =>
                  setMobileMenuOpen(false)
                }
              />
            </nav>

            <button
              type="button"
              onClick={logout}
              className="rounded-xl bg-red-600 px-4 py-3 font-bold"
            >
              Sign out
            </button>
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
                className="rounded-xl border border-slate-200 p-2.5 lg:hidden"
              >
                ☰
              </button>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600">
                  Worker dashboard
                </p>
                <h1 className="text-lg font-black text-slate-950 sm:text-xl">
                  Welcome, {firstName}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                loadProjects({
                  background: true,
                })
              }
              disabled={refreshing}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-50"
            >
              {refreshing
                ? "Refreshing..."
                : "Refresh"}
            </button>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {message && (
            <Notice
              type="success"
              title="Registration successful"
              message={message}
              onClose={() =>
                setMessage("")
              }
            />
          )}

          {error && (
            <Notice
              type="error"
              title="Dashboard update"
              message={error}
              onClose={() =>
                setError("")
              }
            />
          )}

          {!paymentConfirmed && (
            <WorkerPaymentPanel
              workerName={workerName}
              accountStatus={accountStatus}
              paymentStatus={paymentStatus}
              registrationFee={registrationFee}
              paymentReference={paymentReference}
              copiedPaymentField={copiedPaymentField}
              onCopy={copyPaymentDetail}
            />
          )}

          {!accountApproved && (
            <PendingApprovalNotice
              paymentConfirmed={
                paymentConfirmed
              }
              restricted={
                assignmentAccessRestricted
              }
            />
          )}

          {paymentConfirmed && (
            <section className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
              <p className="font-black text-emerald-900">
                Verification payment confirmed
              </p>
              <p className="mt-1 text-sm text-emerald-700">
                Your GHS 100 worker verification payment has been marked as paid.
              </p>
            </section>
          )}

          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-emerald-950 to-green-700 px-6 py-8 text-white shadow-xl sm:px-8">
            <div className="relative z-10 grid gap-8 xl:grid-cols-[1fr_auto] xl:items-center">
              <div>
                <span className="inline-flex rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-emerald-100">
                  Worker portal
                </span>
                <h2 className="mt-5 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">
                  Manage your construction assignments in one place.
                </h2>
                <p className="mt-4 max-w-2xl leading-7 text-slate-300">
                  Review assigned work, respond to opportunities and track project progress.
                </p>

                <div className="mt-6 flex flex-wrap gap-3">
                  <InfoPill
                    label="Profession"
                    value={worker?.profession || "Not specified"}
                  />
                  <InfoPill
                    label="Region"
                    value={worker?.region || "Not specified"}
                  />
                  <InfoPill
                    label="Experience"
                    value={
                      Number.isFinite(
                        Number(
                          worker?.yearsOfExperience
                        )
                      )
                        ? `${worker.yearsOfExperience} years`
                        : "Not specified"
                    }
                  />
                </div>
              </div>

              <div className="min-w-64 rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
                <p className="text-sm text-slate-300">
                  Average project progress
                </p>
                <p className="mt-2 text-4xl font-black">
                  {dashboardStats.averageProgress}%
                </p>
                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-amber-400"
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
              label="Total assignments"
              value={dashboardStats.totalAssignments}
              icon="▣"
              colour="emerald"
            />
            <StatCard
              label="Awaiting response"
              value={dashboardStats.pending}
              icon="◷"
              colour="amber"
            />
            <StatCard
              label="Accepted"
              value={dashboardStats.accepted}
              icon="✓"
              colour="blue"
            />
            <StatCard
              label="Completed"
              value={dashboardStats.completed}
              icon="★"
              colour="purple"
            />
          </section>

          <section className="mt-8">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600">
                  Construction work
                </p>
                <h2 className="mt-1 text-2xl font-black text-slate-950">
                  My Assignments
                </h2>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  "All",
                  "Pending",
                  "Accepted",
                  "Rejected",
                  "Completed",
                ].map((filter) => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() =>
                      setActiveFilter(filter)
                    }
                    className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
                      activeFilter === filter
                        ? "bg-emerald-600 text-white"
                        : "border border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>
            </div>

            {filteredProjects.length > 0 ? (
              <div className="mt-5 grid gap-6 xl:grid-cols-2">
                {filteredProjects.map(
                  (project) => (
                    <AssignmentCard
                      key={project._id}
                      project={project}
                      responding={
                        respondingProjectId ===
                        project._id
                      }
                      disabled={!accountApproved}
                      onRespond={(status) =>
                        setConfirmation({
                          projectId:
                            project._id,
                          projectName:
                            project.projectName ||
                            "this project",
                          status,
                        })
                      }
                    />
                  )
                )}
              </div>
            ) : (
              <EmptyAssignments
                pendingApproval={!accountApproved}
                filtered={
                  activeFilter !== "All"
                }
                onClearFilter={() =>
                  setActiveFilter("All")
                }
              />
            )}
          </section>
        </main>
      </div>

      {confirmation && (
        <ConfirmationModal
          projectName={
            confirmation.projectName
          }
          status={confirmation.status}
          submitting={Boolean(
            respondingProjectId
          )}
          onClose={() => {
            if (!respondingProjectId) {
              setConfirmation(null);
            }
          }}
          onConfirm={() =>
            respondToAssignment(
              confirmation.projectId,
              confirmation.status
            )
          }
        />
      )}
    </div>
  );
}

function WorkerPaymentPanel({
  workerName,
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
              Complete your worker verification payment
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-emerald-50">
              Welcome, {workerName}. Pay the verification fee using the bank or Mobile Money details below. Keep the transaction reference for administrator confirmation.
            </p>
          </div>

          <div className="rounded-2xl border border-white/20 bg-white/10 px-5 py-4">
            <p className="text-xs font-bold uppercase text-emerald-100">
              Verification fee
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
            confirmed={
              accountStatus === "Approved"
            }
          />
          <StatusBadge
            label={`Payment: ${paymentStatus}`}
            confirmed={
              paymentStatus === "Paid"
            }
          />
        </div>

        <div className="mt-6 grid gap-5 xl:grid-cols-2">
          <PaymentMethodCard
            title="Bank transfer"
          >
            <PaymentRow
              label="Bank"
              value={bank.bankName}
              copied={copiedPaymentField === "bankName"}
              onCopy={() =>
                onCopy(
                  "bankName",
                  bank.bankName
                )
              }
            />
            <PaymentRow
              label="Account name"
              value={bank.accountName}
              copied={copiedPaymentField === "bankAccountName"}
              onCopy={() =>
                onCopy(
                  "bankAccountName",
                  bank.accountName
                )
              }
            />
            <PaymentRow
              label="Account number"
              value={bank.accountNumber}
              copied={copiedPaymentField === "bankAccountNumber"}
              onCopy={() =>
                onCopy(
                  "bankAccountNumber",
                  bank.accountNumber
                )
              }
            />
            <PaymentRow
              label="Branch"
              value={bank.branch}
              copied={copiedPaymentField === "bankBranch"}
              onCopy={() =>
                onCopy(
                  "bankBranch",
                  bank.branch
                )
              }
            />
          </PaymentMethodCard>

          <PaymentMethodCard
            title="Mobile Money"
          >
            <PaymentRow
              label="Provider"
              value={mobileMoney.provider}
              copied={copiedPaymentField === "momoProvider"}
              onCopy={() =>
                onCopy(
                  "momoProvider",
                  mobileMoney.provider
                )
              }
            />
            <PaymentRow
              label="Account name"
              value={mobileMoney.accountName}
              copied={copiedPaymentField === "momoAccountName"}
              onCopy={() =>
                onCopy(
                  "momoAccountName",
                  mobileMoney.accountName
                )
              }
            />
            <PaymentRow
              label="Number"
              value={mobileMoney.number}
              copied={copiedPaymentField === "momoNumber"}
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
          <p className="mt-1 text-sm text-blue-800">
            Include this reference in the transfer.
          </p>
          <div className="mt-3 flex flex-col gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="break-all font-black">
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
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white"
            >
              {copiedPaymentField ===
              "paymentReference"
                ? "Copied"
                : "Copy reference"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function PendingApprovalNotice({
  paymentConfirmed,
  restricted,
}) {
  return (
    <section className="mb-6 rounded-3xl border border-amber-200 bg-amber-50 p-5 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
        Account pending approval
      </p>
      <h2 className="mt-1 text-xl font-black text-amber-950">
        Your worker registration is under review
      </h2>
      <p className="mt-2 text-sm leading-6 text-amber-800">
        {paymentConfirmed
          ? "Your verification payment is confirmed. The administration team will complete the remaining identity, Ghana Card and reference checks."
          : "Complete the GHS 100 verification payment. Assignments and approved-only services will become available after payment confirmation and administrator approval."}
      </p>
      {restricted && (
        <p className="mt-3 rounded-xl bg-white/70 px-4 py-3 text-sm font-semibold text-amber-900">
          Assignment access is currently restricted while your account awaits approval.
        </p>
      )}
    </section>
  );
}

function PaymentMethodCard({
  title,
  children,
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <h3 className="font-black text-slate-950">
        {title}
      </h3>
      <div className="mt-5 space-y-3">
        {children}
      </div>
    </article>
  );
}

function PaymentRow({
  label,
  value,
  copied,
  onCopy,
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase text-slate-500">
          {label}
        </p>
        <p className="mt-1 break-all font-black text-slate-900">
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={onCopy}
        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

function StatusBadge({
  label,
  confirmed,
}) {
  return (
    <span
      className={`rounded-full border px-3 py-1.5 text-xs font-bold ${
        confirmed
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-amber-200 bg-amber-50 text-amber-700"
      }`}
    >
      {label}
    </span>
  );
}

function AccountRow({
  label,
  value,
  confirmed,
}) {
  return (
    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
      <span className="text-xs text-slate-400">
        {label}
      </span>
      <span
        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
          confirmed
            ? "bg-emerald-400/10 text-emerald-300"
            : "bg-amber-400/10 text-amber-300"
        }`}
      >
        {value}
      </span>
    </div>
  );
}

function Notice({
  type,
  title,
  message,
  onClose,
}) {
  const success = type === "success";

  return (
    <div
      className={`mb-6 flex items-start justify-between gap-4 rounded-2xl border p-4 ${
        success
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      <div>
        <p className="font-bold">
          {title}
        </p>
        <p className="mt-1 text-sm">
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="font-bold"
      >
        ✕
      </button>
    </div>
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
          ? "bg-emerald-600 text-white"
          : "text-slate-400 hover:bg-white/5 hover:text-white"
      }`}
    >
      <span>{icon}</span>
      {label}
    </Link>
  );
}

function InfoPill({ label, value }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3">
      <p className="text-xs text-slate-300">
        {label}
      </p>
      <p className="mt-1 font-bold text-white">
        {value}
      </p>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  colour,
}) {
  const styles = {
    emerald:
      "bg-emerald-50 text-emerald-700",
    amber:
      "bg-amber-50 text-amber-700",
    blue:
      "bg-blue-50 text-blue-700",
    purple:
      "bg-purple-50 text-purple-700",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-3xl font-black">
            {value}
          </p>
        </div>
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-xl ${styles[colour]}`}
        >
          {icon}
        </span>
      </div>
    </article>
  );
}

function AssignmentCard({
  project,
  responding,
  disabled,
  onRespond,
}) {
  const progress = clampProgress(
    project.progress
  );
  const assignmentStatus =
    project.assignmentStatus ||
    "Pending";
  const projectStatus =
    project.projectStatus ||
    "Not Started";
  const assignmentStyles =
    getAssignmentStyles(
      assignmentStatus
    );
  const projectStyles =
    getProjectStatusStyles(
      projectStatus
    );

  return (
    <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap gap-2">
              <Badge
                label={assignmentStatus}
                styles={assignmentStyles}
              />
              <Badge
                label={projectStatus}
                styles={projectStyles}
              />
            </div>
            <h3 className="mt-4 text-xl font-black">
              {project.projectName ||
                "Construction Project"}
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              {project.projectLocation ||
                "Location not specified"}
            </p>
          </div>
          <span className="rounded-2xl bg-emerald-50 px-3 py-3 text-lg font-black text-emerald-700">
            {progress}%
          </span>
        </div>

        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-blue-500"
            style={{
              width: `${progress}%`,
            }}
          />
        </div>
      </div>

      <div className="p-5 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <AssignmentDetail
            label="Start date"
            value={formatDate(
              project.startDate
            )}
          />
          <AssignmentDetail
            label="Expected completion"
            value={formatDate(
              project.expectedEndDate
            )}
          />
        </div>

        {assignmentStatus ===
          "Pending" && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={
                responding || disabled
              }
              onClick={() =>
                onRespond("Accepted")
              }
              className="rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white disabled:opacity-50"
            >
              Accept assignment
            </button>
            <button
              type="button"
              disabled={
                responding || disabled
              }
              onClick={() =>
                onRespond("Rejected")
              }
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-bold text-red-700 disabled:opacity-50"
            >
              Decline assignment
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function Badge({ label, styles }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold ${styles.badge}`}
    >
      <span
        className={`h-2 w-2 rounded-full ${styles.dot}`}
      />
      {label}
    </span>
  );
}

function AssignmentDetail({
  label,
  value,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 p-4">
      <p className="text-xs font-bold uppercase text-slate-500">
        {label}
      </p>
      <p className="mt-1 font-bold">
        {value}
      </p>
    </div>
  );
}

function EmptyAssignments({
  pendingApproval,
  filtered,
  onClearFilter,
}) {
  return (
    <div className="mt-5 rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
      <span className="text-3xl">
        {pendingApproval ? "⏳" : "🛠"}
      </span>
      <h3 className="mt-5 text-xl font-black">
        {pendingApproval
          ? "Account awaiting approval"
          : filtered
            ? "No assignments match this filter"
            : "No work assigned yet"}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        {pendingApproval
          ? "Complete the verification payment and wait for administrator approval. Assignments will appear after your worker account is activated."
          : "Approved assignments will appear here when work is matched to your profile."}
      </p>
      {filtered &&
        !pendingApproval && (
          <button
            type="button"
            onClick={onClearFilter}
            className="mt-6 rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white"
          >
            View all assignments
          </button>
        )}
    </div>
  );
}

function ConfirmationModal({
  projectName,
  status,
  submitting,
  onClose,
  onConfirm,
}) {
  const accepting =
    status === "Accepted";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
      <section className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-2xl">
        <h2 className="text-2xl font-black">
          {accepting
            ? "Accept assignment?"
            : "Decline assignment?"}
        </h2>
        <p className="mt-3 text-slate-600">
          Confirm your response for {projectName}.
        </p>
        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border px-5 py-3 font-bold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className={`rounded-xl px-5 py-3 font-bold text-white ${
              accepting
                ? "bg-emerald-600"
                : "bg-red-600"
            }`}
          >
            {submitting
              ? "Updating..."
              : accepting
                ? "Accept"
                : "Decline"}
          </button>
        </div>
      </section>
    </div>
  );
}

function WorkerPortalSkeleton() {
  return (
    <div className="min-h-screen animate-pulse bg-slate-100">
      <div className="h-20 bg-white" />
      <main className="space-y-6 p-8 lg:ml-72">
        <div className="h-64 rounded-3xl bg-slate-300" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map(
            (item) => (
              <div
                key={item}
                className="h-28 rounded-2xl bg-white"
              />
            )
          )}
        </div>
      </main>
    </div>
  );
}
