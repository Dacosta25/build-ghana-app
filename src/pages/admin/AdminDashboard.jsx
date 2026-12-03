import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import SearchFilters from "../../components/admin/SearchFilters";
import WorkerDetailsModal from "../../components/admin/WorkerDetailsModal";
import DiasporaDetailsModal from "../../components/admin/DiasporaDetailsModal";
import DiasporaTable from "../../components/admin/DiasporaTable";
import WorkerTable from "../../components/admin/WorkerTable";
import ProjectManagement from "../../components/admin/ProjectManagement";
import FinancialSummaryDashboard from "../../components/admin/FinancialSummaryDashboard";
import CommissionPaymentHistory from "../../components/admin/CommissionPaymentHistory";
import PublicChatInbox from "../../components/admin/PublicChatInbox";

import {
  adminFetch,
} from "../../utils/adminApi";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const SECTIONS = [
  {
    id: "overview",
    label: "Overview",
    description:
      "Dashboard and financial summary",
    icon: "⌂",
  },
  {
    id: "projects",
    label: "Projects",
    description:
      "Manage construction projects",
    icon: "▣",
  },
  {
    id: "support",
    label: "Live Support",
    description:
      "Respond to public enquiries",
    icon: "◉",
  },
  {
    id: "registrations",
    label: "Registrations",
    description:
      "Review clients and workers",
    icon: "♟",
  },
];

const getStoredAdmin = () => {
  try {
    const storedAdmin =
      localStorage.getItem("admin");

    return storedAdmin
      ? JSON.parse(storedAdmin)
      : null;
  } catch {
    return null;
  }
};

const normaliseCollection = (
  data,
  propertyName
) => {
  if (Array.isArray(data)) {
    return data;
  }

  if (
    Array.isArray(
      data?.[propertyName]
    )
  ) {
    return data[propertyName];
  }

  return [];
};

export default function AdminDashboard() {
  const navigate =
    useNavigate();

  const [admin] =
    useState(getStoredAdmin);

  const [diaspora, setDiaspora] =
    useState([]);

  const [workers, setWorkers] =
    useState([]);

  const [projects, setProjects] =
    useState([]);

  const [
    selectedPerson,
    setSelectedPerson,
  ] = useState(null);

  const [
    selectedWorker,
    setSelectedWorker,
  ] = useState(null);

  const [
    searchTerm,
    setSearchTerm,
  ] = useState("");

  const [
    statusFilter,
    setStatusFilter,
  ] = useState("All");

  const [
    registrationType,
    setRegistrationType,
  ] = useState("clients");

  const [
    activeSection,
    setActiveSection,
  ] = useState("overview");

  const [loading, setLoading] =
    useState(true);

  const [
    refreshing,
    setRefreshing,
  ] = useState(false);

  const [error, setError] =
    useState("");

  const [notice, setNotice] =
    useState(null);

  const [
    mobileMenuOpen,
    setMobileMenuOpen,
  ] = useState(false);

  const [
    actionKey,
    setActionKey,
  ] = useState("");

  const [
    commissionHistoryRefreshKey,
    setCommissionHistoryRefreshKey,
  ] = useState(0);

  const clearAdminSession =
    useCallback(() => {
      localStorage.removeItem(
        "adminToken"
      );

      localStorage.removeItem(
        "admin"
      );
    }, []);

  const handleExpiredSession =
    useCallback(() => {
      clearAdminSession();

      navigate(
        "/admin/login",
        {
          replace: true,
        }
      );
    }, [
      clearAdminSession,
      navigate,
    ]);

  const loadDashboardData =
    useCallback(
      async ({
        showFullLoader = false,
      } = {}) => {
        try {
          if (showFullLoader) {
            setLoading(true);
          } else {
            setRefreshing(true);
          }

          setError("");

          const [
            diasporaData,
            workersData,
            projectsData,
          ] = await Promise.all([
            adminFetch(
              `${API_URL}/diaspora`
            ),

            adminFetch(
              `${API_URL}/workers`
            ),

            adminFetch(
              `${API_URL}/projects`
            ),
          ]);

          setDiaspora(
            normaliseCollection(
              diasporaData,
              "diaspora"
            )
          );

          setWorkers(
            normaliseCollection(
              workersData,
              "workers"
            )
          );

          setProjects(
            normaliseCollection(
              projectsData,
              "projects"
            )
          );

          setCommissionHistoryRefreshKey(
            (current) =>
              current + 1
          );

          if (!showFullLoader) {
            setNotice({
              type: "success",
              title:
                "Dashboard refreshed",
              message:
                "The latest registrations, projects and financial data have been loaded.",
            });
          }
        } catch (requestError) {
          console.error(
            "Load admin dashboard error:",
            requestError
          );

          const message =
            requestError.message ||
            "Unable to load the administrator dashboard.";

          if (
            message
              .toLowerCase()
              .includes("authentication") ||
            message
              .toLowerCase()
              .includes("token") ||
            message
              .toLowerCase()
              .includes("session")
          ) {
            handleExpiredSession();
            return;
          }

          setError(message);
        } finally {
          setLoading(false);
          setRefreshing(false);
        }
      },
      [handleExpiredSession]
    );

  useEffect(() => {
    loadDashboardData({
      showFullLoader: true,
    });
  }, [loadDashboardData]);

  const replaceDiasporaRecord = (
    updatedDiaspora
  ) => {
    if (!updatedDiaspora?._id) {
      return;
    }

    setDiaspora((current) =>
      current.map((person) =>
        person._id ===
        updatedDiaspora._id
          ? updatedDiaspora
          : person
      )
    );

    setSelectedPerson((current) =>
      current?._id ===
      updatedDiaspora._id
        ? updatedDiaspora
        : current
    );
  };

  const replaceWorkerRecord = (
    updatedWorker
  ) => {
    if (!updatedWorker?._id) {
      return;
    }

    setWorkers((current) =>
      current.map((worker) =>
        worker._id ===
        updatedWorker._id
          ? updatedWorker
          : worker
      )
    );

    setSelectedWorker((current) =>
      current?._id ===
      updatedWorker._id
        ? updatedWorker
        : current
    );
  };

  const updateDiasporaStatus =
    async (id, action) => {
      const currentActionKey =
        `diaspora-${id}-${action}`;

      if (actionKey) {
        return;
      }

      try {
        setActionKey(
          currentActionKey
        );

        setNotice(null);

        const updatedDiaspora =
          await adminFetch(
            `${API_URL}/diaspora/${id}/${action}`,
            {
              method: "PUT",
            }
          );

        replaceDiasporaRecord(
          updatedDiaspora
        );

        setNotice({
          type: "success",
          title:
            "Client registration updated",
          message:
            action === "approve"
              ? "The diaspora client registration has been approved."
              : "The diaspora client registration has been rejected.",
        });
      } catch (requestError) {
        console.error(
          `${action} diaspora error:`,
          requestError
        );

        setNotice({
          type: "error",
          title:
            "Client update failed",
          message:
            requestError.message ||
            `Unable to ${action} the client registration.`,
        });
      } finally {
        setActionKey("");
      }
    };

  const updateWorkerStatus =
    async (id, action) => {
      const currentActionKey =
        `worker-${id}-${action}`;

      if (actionKey) {
        return;
      }

      try {
        setActionKey(
          currentActionKey
        );

        setNotice(null);

        const updatedWorker =
          await adminFetch(
            `${API_URL}/workers/${id}/${action}`,
            {
              method: "PUT",
            }
          );

        replaceWorkerRecord(
          updatedWorker
        );

        setNotice({
          type: "success",
          title:
            "Worker registration updated",
          message:
            action === "approve"
              ? "The worker registration has been approved."
              : "The worker registration has been rejected.",
        });
      } catch (requestError) {
        console.error(
          `${action} worker error:`,
          requestError
        );

        setNotice({
          type: "error",
          title:
            "Worker update failed",
          message:
            requestError.message ||
            `Unable to ${action} the worker registration.`,
        });
      } finally {
        setActionKey("");
      }
    };

  const approveDiaspora = (id) =>
    updateDiasporaStatus(
      id,
      "approve"
    );

  const rejectDiaspora = (id) =>
    updateDiasporaStatus(
      id,
      "reject"
    );

  const approveWorker = (id) =>
    updateWorkerStatus(
      id,
      "approve"
    );

  const rejectWorker = (id) =>
    updateWorkerStatus(
      id,
      "reject"
    );

  const markPaid = async (
    type,
    id
  ) => {
    if (actionKey) {
      return;
    }

    try {
      setActionKey(
        `${type}-${id}-pay`
      );

      setNotice(null);

      const updatedRegistration =
        await adminFetch(
          `${API_URL}/${type}/${id}/pay`,
          {
            method: "PUT",
          }
        );

      if (
        type === "diaspora"
      ) {
        replaceDiasporaRecord(
          updatedRegistration
        );
      }

      if (
        type === "workers"
      ) {
        replaceWorkerRecord(
          updatedRegistration
        );
      }

      setNotice({
        type: "success",
        title:
          "Payment status updated",
        message:
          "The registration fee has been marked as paid.",
      });
    } catch (requestError) {
      console.error(
        "Mark payment error:",
        requestError
      );

      setNotice({
        type: "error",
        title:
          "Payment update failed",
        message:
          requestError.message ||
          "Unable to update the payment status.",
      });
    } finally {
      setActionKey("");
    }
  };

  const filteredDiaspora =
    useMemo(() => {
      const cleanSearchTerm =
        searchTerm
          .trim()
          .toLowerCase();

      return diaspora.filter(
        (person) => {
          const searchableValues = [
            person.fullName,
            person.email,
            person.phone,
            person.country,
            person.city,
          ]
            .filter(Boolean)
            .map((value) =>
              String(
                value
              ).toLowerCase()
            );

          const matchesSearch =
            !cleanSearchTerm ||
            searchableValues.some(
              (value) =>
                value.includes(
                  cleanSearchTerm
                )
            );

          const matchesStatus =
            statusFilter ===
              "All" ||
            person.status ===
              statusFilter ||
            (
              statusFilter ===
                "Paid" &&
              person.feePaid
            ) ||
            (
              statusFilter ===
                "Unpaid" &&
              !person.feePaid
            );

          return (
            matchesSearch &&
            matchesStatus
          );
        }
      );
    }, [
      diaspora,
      searchTerm,
      statusFilter,
    ]);

  const filteredWorkers =
    useMemo(() => {
      const cleanSearchTerm =
        searchTerm
          .trim()
          .toLowerCase();

      return workers.filter(
        (worker) => {
          const searchableValues = [
            worker.fullName,
            worker.email,
            worker.phone,
            worker.profession,
            worker.region,
            worker.city,
          ]
            .filter(Boolean)
            .map((value) =>
              String(
                value
              ).toLowerCase()
            );

          const matchesSearch =
            !cleanSearchTerm ||
            searchableValues.some(
              (value) =>
                value.includes(
                  cleanSearchTerm
                )
            );

          const matchesStatus =
            statusFilter ===
              "All" ||
            worker.status ===
              statusFilter ||
            (
              statusFilter ===
                "Paid" &&
              worker.feePaid
            ) ||
            (
              statusFilter ===
                "Unpaid" &&
              !worker.feePaid
            );

          return (
            matchesSearch &&
            matchesStatus
          );
        }
      );
    }, [
      workers,
      searchTerm,
      statusFilter,
    ]);

  const dashboardSummary =
    useMemo(() => {
      const pendingClients =
        diaspora.filter(
          (person) =>
            person.status ===
            "Pending"
        ).length;

      const approvedClients =
        diaspora.filter(
          (person) =>
            person.status ===
            "Approved"
        ).length;

      const unpaidClients =
        diaspora.filter(
          (person) =>
            !person.feePaid
        ).length;

      const pendingWorkers =
        workers.filter(
          (worker) =>
            worker.status ===
            "Pending"
        ).length;

      const approvedWorkers =
        workers.filter(
          (worker) =>
            worker.status ===
            "Approved"
        ).length;

      const unpaidWorkers =
        workers.filter(
          (worker) =>
            !worker.feePaid
        ).length;

      const activeProjects =
        projects.filter(
          (project) => {
            const status =
              String(
                project.projectStatus ||
                  ""
              ).toLowerCase();

            return (
              status.includes(
                "progress"
              ) ||
              status.includes(
                "active"
              )
            );
          }
        ).length;

      const completedProjects =
        projects.filter(
          (project) => {
            const status =
              String(
                project.projectStatus ||
                  ""
              ).toLowerCase();

            return (
              status.includes(
                "complete"
              ) ||
              Number(
                project.progress
              ) === 100
            );
          }
        ).length;

      return {
        pendingClients,
        approvedClients,
        unpaidClients,
        pendingWorkers,
        approvedWorkers,
        unpaidWorkers,
        activeProjects,
        completedProjects,
        totalRegistrations:
          diaspora.length +
          workers.length,
        pendingApprovals:
          pendingClients +
          pendingWorkers,
      };
    }, [
      diaspora,
      workers,
      projects,
    ]);

  const recentRegistrations =
    useMemo(() => {
      const clients =
        diaspora.map((person) => ({
          ...person,
          accountType:
            "Diaspora client",
        }));

      const workerAccounts =
        workers.map((worker) => ({
          ...worker,
          accountType:
            "Worker",
        }));

      return [
        ...clients,
        ...workerAccounts,
      ]
        .sort(
          (first, second) =>
            new Date(
              second.createdAt || 0
            ) -
            new Date(
              first.createdAt || 0
            )
        )
        .slice(0, 6);
    }, [
      diaspora,
      workers,
    ]);

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
  };

  const switchSection = (
    sectionId
  ) => {
    setActiveSection(sectionId);
    setMobileMenuOpen(false);
    setNotice(null);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleAdminLogout = () => {
    clearAdminSession();

    navigate(
      "/admin/login",
      {
        replace: true,
      }
    );
  };

  const currentSection =
    SECTIONS.find(
      (section) =>
        section.id ===
        activeSection
    ) || SECTIONS[0];

  const adminName =
    admin?.fullName ||
    "Administrator";

  const adminInitial =
    adminName
      .trim()
      .charAt(0)
      .toUpperCase() ||
    "A";

  if (loading) {
    return (
      <AdminDashboardSkeleton />
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col bg-slate-950 text-white lg:flex">
        <AdminBrand />

        <nav className="flex-1 overflow-y-auto px-4 py-6">
          <p className="px-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
            Workspace
          </p>

          <div className="mt-3 space-y-2">
            {SECTIONS.map(
              (section) => (
                <NavigationButton
                  key={section.id}
                  section={section}
                  active={
                    activeSection ===
                    section.id
                  }
                  badge={
                    section.id ===
                    "registrations"
                      ? dashboardSummary.pendingApprovals
                      : null
                  }
                  onClick={() =>
                    switchSection(
                      section.id
                    )
                  }
                />
              )
            )}
          </div>

          <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-blue-600 font-black">
                {adminInitial}
              </span>

              <div className="min-w-0">
                <p className="truncate text-sm font-bold">
                  {adminName}
                </p>

                <p className="truncate text-xs text-slate-400">
                  {admin?.email ||
                    "Administrator"}
                </p>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs text-slate-400">
                Access
              </span>

              <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs font-bold text-emerald-300">
                Administrator
              </span>
            </div>
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <button
            type="button"
            onClick={
              handleAdminLogout
            }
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
        <MobileNavigation
          activeSection={
            activeSection
          }
          pendingApprovals={
            dashboardSummary.pendingApprovals
          }
          adminName={
            adminName
          }
          adminEmail={
            admin?.email
          }
          adminInitial={
            adminInitial
          }
          onSelect={
            switchSection
          }
          onClose={() =>
            setMobileMenuOpen(
              false
            )
          }
          onLogout={
            handleAdminLogout
          }
        />
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
          <div className="flex min-h-16 items-center justify-between gap-3 px-3 py-3 min-px-4 sm:min-h-20 sm:px-6 sm:py-0 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(
                    true
                  )
                }
                aria-label="Open navigation"
                className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
              >
                ☰
              </button>

              <div className="min-w-0">
                <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-blue-600 sm:text-xs">
                  Administration
                </p>

                <h1 className="truncate text-base font-black text-slate-950 sm:text-xl">
                  {
                    currentSection.label
                  }
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() =>
                  loadDashboardData()
                }
                disabled={refreshing}
                className="hidden rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:inline-flex"
              >
                {refreshing
                  ? "Refreshing..."
                  : "Refresh"}
              </button>

              <button
                type="button"
                onClick={() =>
                  loadDashboardData()
                }
                disabled={refreshing}
                aria-label="Refresh dashboard"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-lg text-slate-700 disabled:opacity-50 sm:hidden"
              >
                ↻
              </button>

              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-slate-950 font-black text-white">
                {adminInitial}
              </span>
            </div>
          </div>
        </header>

        <main className="px-3 py-5 min-px-4 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
          {notice && (
            <DashboardNotice
              notice={notice}
              onClose={() =>
                setNotice(null)
              }
            />
          )}

          {error && (
            <DashboardError
              error={error}
              refreshing={
                refreshing
              }
              onRetry={() =>
                loadDashboardData()
              }
            />
          )}

          {actionKey && (
            <div className="mb-5 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-700">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700" />

              <p className="text-sm font-bold">
                Updating registration…
              </p>
            </div>
          )}

          {activeSection ===
            "overview" && (
            <OverviewSection
              adminName={
                adminName
              }
              summary={
                dashboardSummary
              }
              projects={
                projects
              }
              recentRegistrations={
                recentRegistrations
              }
              commissionHistoryRefreshKey={
                commissionHistoryRefreshKey
              }
              onNavigate={
                switchSection
              }
            />
          )}

          {activeSection ===
            "projects" && (
            <WorkspaceSection
              eyebrow="Project operations"
              title="Construction projects"
              description="Create projects, assign workers, manage progress and review construction records."
              count={
                projects.length
              }
              countLabel={
                projects.length === 1
                  ? "project"
                  : "projects"
              }
            >
              <ProjectManagement
                diaspora={
                  diaspora
                }
                workers={
                  workers
                }
                projects={
                  projects
                }
                setProjects={
                  setProjects
                }
              />
            </WorkspaceSection>
          )}

          {activeSection ===
            "support" && (
            <WorkspaceSection
              eyebrow="Public enquiries"
              title="Live support"
              description="View website enquiries and reply to visitors in real time."
            >
              <PublicChatInbox />
            </WorkspaceSection>
          )}

          {activeSection ===
            "registrations" && (
            <RegistrationsSection
              registrationType={
                registrationType
              }
              setRegistrationType={
                setRegistrationType
              }
              searchTerm={
                searchTerm
              }
              setSearchTerm={
                setSearchTerm
              }
              statusFilter={
                statusFilter
              }
              setStatusFilter={
                setStatusFilter
              }
              clearFilters={
                clearFilters
              }
              summary={
                dashboardSummary
              }
              filteredDiaspora={
                filteredDiaspora
              }
              filteredWorkers={
                filteredWorkers
              }
              setSelectedPerson={
                setSelectedPerson
              }
              setSelectedWorker={
                setSelectedWorker
              }
              approveDiaspora={
                approveDiaspora
              }
              rejectDiaspora={
                rejectDiaspora
              }
              approveWorker={
                approveWorker
              }
              rejectWorker={
                rejectWorker
              }
              markPaid={
                markPaid
              }
            />
          )}
        </main>
      </div>

      <DiasporaDetailsModal
        selectedPerson={
          selectedPerson
        }
        setSelectedPerson={
          setSelectedPerson
        }
      />

      <WorkerDetailsModal
        selectedWorker={
          selectedWorker
        }
        setSelectedWorker={
          setSelectedWorker
        }
      />
    </div>
  );
}

function AdminBrand() {
  return (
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
            Administration
          </span>
        </span>
      </Link>
    </div>
  );
}

function NavigationButton({
  section,
  active,
  badge,
  onClick,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left transition ${
        active
          ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30"
          : "text-slate-400 hover:bg-white/5 hover:text-white"
      }`}
    >
      <span className="flex h-8 w-8 flex-none items-center justify-center text-lg">
        {section.icon}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">
          {section.label}
        </span>

        <span
          className={`mt-0.5 block truncate text-xs ${
            active
              ? "text-blue-100"
              : "text-slate-500"
          }`}
        >
          {section.description}
        </span>
      </span>

      {Number(badge) > 0 && (
        <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-amber-400 px-2 text-xs font-black text-slate-950">
          {badge}
        </span>
      )}
    </button>
  );
}

function MobileNavigation({
  activeSection,
  pendingApprovals,
  adminName,
  adminEmail,
  adminInitial,
  onSelect,
  onClose,
  onLogout,
}) {
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close navigation"
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"
      />

      <aside className="relative flex h-full w-[min(88vw,340px)] flex-col bg-slate-950 text-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 font-black text-slate-950">
              G
            </span>

            <span>
              <span className="block font-bold">
                GoBuild Ghana
              </span>

              <span className="block text-xs uppercase tracking-wider text-slate-400">
                Administration
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          <div className="space-y-2">
            {SECTIONS.map(
              (section) => (
                <NavigationButton
                  key={section.id}
                  section={section}
                  active={
                    activeSection ===
                    section.id
                  }
                  badge={
                    section.id ===
                    "registrations"
                      ? pendingApprovals
                      : null
                  }
                  onClick={() =>
                    onSelect(
                      section.id
                    )
                  }
                />
              )
            )}
          </div>
        </nav>

        <div className="safe-bottom border-t border-white/10 p-4">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 font-black">
              {adminInitial}
            </span>

            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {adminName}
              </p>

              <p className="truncate text-xs text-slate-400">
                {adminEmail ||
                  "Administrator"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="w-full rounded-xl bg-red-600 px-4 py-3 font-bold text-white"
          >
            Sign out
          </button>
        </div>
      </aside>
    </div>
  );
}

function OverviewSection({
  adminName,
  summary,
  projects,
  recentRegistrations,
  commissionHistoryRefreshKey,
  onNavigate,
}) {
  const firstName =
    adminName
      .trim()
      .split(/\s+/)[0] ||
    "Administrator";

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 px-5 py-8 text-white shadow-xl sm:px-8">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl" />

        <div className="relative z-10 grid gap-8 xl:grid-cols-[1fr_auto] xl:items-center">
          <div>
            <span className="inline-flex rounded-full border border-blue-300/30 bg-blue-400/10 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
              Administration overview
            </span>

            <h2 className="mt-5 text-3xl font-black leading-tight sm:text-4xl">
              Welcome back,{" "}
              {firstName}.
            </h2>

            <p className="mt-4 max-w-2xl leading-7 text-slate-300">
              Review pending accounts, manage
              construction projects and respond to
              support enquiries from one workspace.
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur">
            <p className="text-sm text-slate-300">
              Awaiting approval
            </p>

            <p className="mt-2 text-4xl font-black">
              {
                summary.pendingApprovals
              }
            </p>

            <button
              type="button"
              onClick={() =>
                onNavigate(
                  "registrations"
                )
              }
              className="mt-4 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950"
            >
              Review registrations
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 min-grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <OverviewCard
          label="Total registrations"
          value={
            summary.totalRegistrations
          }
          description="Clients and workers"
          icon="♟"
          colour="blue"
        />

        <OverviewCard
          label="Pending approvals"
          value={
            summary.pendingApprovals
          }
          description="Requires review"
          icon="◷"
          colour="amber"
        />

        <OverviewCard
          label="Active projects"
          value={
            summary.activeProjects
          }
          description={`${projects.length} total projects`}
          icon="▣"
          colour="emerald"
        />

        <OverviewCard
          label="Completed projects"
          value={
            summary.completedProjects
          }
          description="Recorded as complete"
          icon="✓"
          colour="purple"
        />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
        <div className="min-w-0">
          <SectionCard
            title="Financial summary"
            description="Project budgets, approved payments, expenses and commission records."
          >
            <FinancialSummaryDashboard
              refreshKey={
                projects
              }
            />
          </SectionCard>
        </div>

        <SectionCard
          title="Quick actions"
          description="Open the most frequently used workspaces."
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <QuickAction
              icon="▣"
              title="Manage projects"
              description={`${projects.length} projects available`}
              onClick={() =>
                onNavigate(
                  "projects"
                )
              }
              colour="blue"
            />

            <QuickAction
              icon="♟"
              title="Review registrations"
              description={`${summary.pendingApprovals} awaiting approval`}
              onClick={() =>
                onNavigate(
                  "registrations"
                )
              }
              colour="amber"
            />

            <QuickAction
              icon="◉"
              title="Open live support"
              description="View visitor conversations"
              onClick={() =>
                onNavigate(
                  "support"
                )
              }
              colour="emerald"
            />
          </div>
        </SectionCard>
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <SectionCard
          title="Recent registrations"
          description="Latest client and worker accounts."
        >
          {recentRegistrations.length >
          0 ? (
            <div className="space-y-3">
              {recentRegistrations.map(
                (
                  registration,
                  index
                ) => (
                  <RecentRegistration
                    key={
                      registration._id ||
                      index
                    }
                    registration={
                      registration
                    }
                  />
                )
              )}
            </div>
          ) : (
            <EmptyState
              title="No registrations yet"
              description="New client and worker registrations will appear here."
            />
          )}
        </SectionCard>

        <SectionCard
          title="Commission history"
          description="Recent project commission payment records."
        >
          <CommissionPaymentHistory
            refreshKey={
              commissionHistoryRefreshKey
            }
          />
        </SectionCard>
      </section>
    </div>
  );
}

function RegistrationsSection({
  registrationType,
  setRegistrationType,
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  clearFilters,
  summary,
  filteredDiaspora,
  filteredWorkers,
  setSelectedPerson,
  setSelectedWorker,
  approveDiaspora,
  rejectDiaspora,
  approveWorker,
  rejectWorker,
  markPaid,
}) {
  return (
    <WorkspaceSection
      eyebrow="Account management"
      title="Registrations"
      description="Search, review and update diaspora client and worker registrations."
      count={
        summary.pendingApprovals
      }
      countLabel="pending"
    >
      <div className="mb-6 grid grid-cols-1 gap-3 min-grid-cols-2 xl:grid-cols-4">
        <RegistrationMetric
          label="Pending clients"
          value={
            summary.pendingClients
          }
          colour="amber"
        />

        <RegistrationMetric
          label="Approved clients"
          value={
            summary.approvedClients
          }
          colour="blue"
        />

        <RegistrationMetric
          label="Pending workers"
          value={
            summary.pendingWorkers
          }
          colour="orange"
        />

        <RegistrationMetric
          label="Approved workers"
          value={
            summary.approvedWorkers
          }
          colour="green"
        />
      </div>

      <div className="mb-5 flex overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-1">
        <button
          type="button"
          onClick={() =>
            setRegistrationType(
              "clients"
            )
          }
          className={`min-w-max flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
            registrationType ===
            "clients"
              ? "bg-white text-blue-700 shadow-sm"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Diaspora clients
          <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-xs">
            {
              filteredDiaspora.length
            }
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setRegistrationType(
              "workers"
            )
          }
          className={`min-w-max flex-1 rounded-lg px-4 py-2.5 text-sm font-bold transition ${
            registrationType ===
            "workers"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          Workers
          <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs">
            {
              filteredWorkers.length
            }
          </span>
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <SearchFilters
          searchTerm={
            searchTerm
          }
          setSearchTerm={
            setSearchTerm
          }
          statusFilter={
            statusFilter
          }
          setStatusFilter={
            setStatusFilter
          }
          clearFilters={
            clearFilters
          }
        />
      </div>

      <div className="-mx-1 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {registrationType ===
        "clients" ? (
          <DiasporaTable
            filteredDiaspora={
              filteredDiaspora
            }
            setSelectedPerson={
              setSelectedPerson
            }
            approveDiaspora={
              approveDiaspora
            }
            rejectDiaspora={
              rejectDiaspora
            }
            markPaid={
              markPaid
            }
          />
        ) : (
          <WorkerTable
            filteredWorkers={
              filteredWorkers
            }
            setSelectedWorker={
              setSelectedWorker
            }
            approveWorker={
              approveWorker
            }
            rejectWorker={
              rejectWorker
            }
            markPaid={
              markPaid
            }
          />
        )}
      </div>
    </WorkspaceSection>
  );
}

function WorkspaceSection({
  eyebrow,
  title,
  description,
  count,
  countLabel,
  children,
}) {
  return (
    <section>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
            {eyebrow}
          </p>

          <h2 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">
            {title}
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
            {description}
          </p>
        </div>

        {Number.isFinite(
          count
        ) && (
          <span className="w-fit rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700">
            {count} {countLabel}
          </span>
        )}
      </div>

      <div className="min-w-0 rounded-3xl border border-slate-200 bg-white p-3 shadow-sm min-p-4 sm:p-6">
        {children}
      </div>
    </section>
  );
}

function SectionCard({
  title,
  description,
  children,
}) {
  return (
    <section className="min-w-0 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm min-p-5 sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-black text-slate-950">
          {title}
        </h2>

        <p className="mt-1 text-sm leading-6 text-slate-500">
          {description}
        </p>
      </div>

      {children}
    </section>
  );
}

function OverviewCard({
  label,
  value,
  description,
  icon,
  colour,
}) {
  const styles = {
    blue:
      "bg-blue-50 text-blue-700",
    amber:
      "bg-amber-50 text-amber-700",
    emerald:
      "bg-emerald-50 text-emerald-700",
    purple:
      "bg-purple-50 text-purple-700",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm min-p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-2 text-3xl font-black text-slate-950">
            {value}
          </p>

          <p className="mt-1 truncate text-xs text-slate-400">
            {description}
          </p>
        </div>

        <span
          className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl text-lg font-black ${
            styles[colour] ||
            styles.blue
          }`}
        >
          {icon}
        </span>
      </div>
    </article>
  );
}

function RegistrationMetric({
  label,
  value,
  colour,
}) {
  const styles = {
    amber:
      "border-amber-200 bg-amber-50 text-amber-800",
    blue:
      "border-blue-200 bg-blue-50 text-blue-800",
    orange:
      "border-orange-200 bg-orange-50 text-orange-800",
    green:
      "border-emerald-200 bg-emerald-50 text-emerald-800",
  };

  return (
    <article
      className={`rounded-2xl border p-4 ${
        styles[colour]
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-wider opacity-80">
        {label}
      </p>

      <p className="mt-2 text-2xl font-black">
        {value}
      </p>
    </article>
  );
}

function QuickAction({
  icon,
  title,
  description,
  colour,
  onClick,
}) {
  const styles = {
    blue:
      "bg-blue-50 text-blue-700",
    amber:
      "bg-amber-50 text-amber-700",
    emerald:
      "bg-emerald-50 text-emerald-700",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-2xl border border-slate-200 p-4 text-left transition hover:border-blue-300 hover:bg-slate-50"
    >
      <span
        className={`flex h-11 w-11 flex-none items-center justify-center rounded-xl font-black ${
          styles[colour]
        }`}
      >
        {icon}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block font-black text-slate-900">
          {title}
        </span>

        <span className="mt-1 block truncate text-xs text-slate-500">
          {description}
        </span>
      </span>

      <span className="text-slate-400">
        →
      </span>
    </button>
  );
}

function RecentRegistration({
  registration,
}) {
  const status =
    registration.status ||
    "Pending";

  const approved =
    status === "Approved";

  const rejected =
    status === "Rejected";

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3 sm:p-4">
      <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-slate-100 font-black text-slate-700">
        {String(
          registration.fullName ||
            "A"
        )
          .charAt(0)
          .toUpperCase()}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-slate-900">
          {registration.fullName ||
            "Registration"}
        </p>

        <p className="mt-0.5 truncate text-xs text-slate-500">
          {
            registration.accountType
          }
          {registration.email
            ? ` · ${registration.email}`
            : ""}
        </p>
      </div>

      <span
        className={`rounded-full px-2.5 py-1 text-xs font-bold ${
          approved
            ? "bg-emerald-50 text-emerald-700"
            : rejected
              ? "bg-red-50 text-red-700"
              : "bg-amber-50 text-amber-700"
        }`}
      >
        {status}
      </span>
    </div>
  );
}

function DashboardNotice({
  notice,
  onClose,
}) {
  const success =
    notice.type === "success";

  return (
    <div
      role={
        success
          ? "status"
          : "alert"
      }
      className={`mb-5 flex items-start justify-between gap-4 rounded-2xl border p-4 ${
        success
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-red-700"
      }`}
    >
      <div>
        <p className="font-bold">
          {notice.title}
        </p>

        <p className="mt-1 text-sm">
          {notice.message}
        </p>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="font-bold"
      >
        ✕
      </button>
    </div>
  );
}

function DashboardError({
  error,
  refreshing,
  onRetry,
}) {
  return (
    <div
      role="alert"
      className="mb-6 flex flex-col gap-4 rounded-2xl border border-red-200 bg-red-50 p-5 text-red-700 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="font-bold">
          Dashboard data could not be loaded
        </p>

        <p className="mt-1 text-sm">
          {error}
        </p>
      </div>

      <button
        type="button"
        onClick={onRetry}
        disabled={refreshing}
        className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
      >
        {refreshing
          ? "Retrying..."
          : "Try again"}
      </button>
    </div>
  );
}

function EmptyState({
  title,
  description,
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
      <p className="font-black text-slate-900">
        {title}
      </p>

      <p className="mt-2 text-sm text-slate-500">
        {description}
      </p>
    </div>
  );
}

function AdminDashboardSkeleton() {
  return (
    <div className="min-h-screen bg-slate-100">
      <aside className="fixed inset-y-0 left-0 hidden w-72 animate-pulse bg-slate-900 lg:block" />

      <div className="lg:pl-72">
        <div className="h-20 border-b border-slate-200 bg-white" />

        <main className="space-y-6 px-4 py-8 sm:px-6 lg:px-8">
          <div className="h-64 animate-pulse rounded-3xl bg-slate-300" />

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map(
              (item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl bg-white"
                />
              )
            )}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.4fr_0.6fr]">
            <div className="h-96 animate-pulse rounded-3xl bg-white" />

            <div className="h-96 animate-pulse rounded-3xl bg-white" />
          </div>
        </main>
      </div>
    </div>
  );
}