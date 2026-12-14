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

const SECTIONS = [
  {
    id: "overview",
    label: "Overview",
    description: "Dashboard and financial summary",
    icon: "⌂",
  },
  {
    id: "projects",
    label: "Projects",
    description: "Manage construction projects",
    icon: "▣",
  },
  {
    id: "payments",
    label: "Payment Requests",
    description: "Approve or reject submitted payments",
    icon: "GH₵",
  },
  {
    id: "support",
    label: "Live Support",
    description: "Respond to public enquiries",
    icon: "◉",
  },
  {
    id: "registrations",
    label: "Registrations",
    description: "Review clients and workers",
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

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) {
    return "Not available";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short",
    }
  ).format(date);
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [admin] = useState(getStoredAdmin);
  const [diaspora, setDiaspora] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [registrationType, setRegistrationType] = useState("clients");
  const [activeSection, setActiveSection] = useState("overview");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [actionKey, setActionKey] = useState("");
  const [commissionHistoryRefreshKey, setCommissionHistoryRefreshKey] = useState(0);

  const clearAdminSession = useCallback(() => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("admin");
  }, []);

  const handleExpiredSession = useCallback(() => {
    clearAdminSession();
    navigate("/admin/login", {
      replace: true,
    });
  }, [clearAdminSession, navigate]);

  const loadDashboardData = useCallback(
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
          adminFetch("/diaspora"),
          adminFetch("/workers"),
          adminFetch("/projects"),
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
          (current) => current + 1
        );

        if (!showFullLoader) {
          setNotice({
            type: "success",
            title: "Dashboard refreshed",
            message:
              "The latest registrations, projects, payment requests and financial data have been loaded.",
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
          message.toLowerCase().includes("authentication") ||
          message.toLowerCase().includes("token") ||
          message.toLowerCase().includes("session")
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
    void loadDashboardData({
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
        person._id === updatedDiaspora._id
          ? updatedDiaspora
          : person
      )
    );

    setSelectedPerson((current) =>
      current?._id === updatedDiaspora._id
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
        worker._id === updatedWorker._id
          ? updatedWorker
          : worker
      )
    );

    setSelectedWorker((current) =>
      current?._id === updatedWorker._id
        ? updatedWorker
        : current
    );
  };

  const replaceProjectRecord = (
    updatedProject
  ) => {
    if (!updatedProject?._id) {
      return;
    }

    setProjects((current) =>
      current.map((project) =>
        project._id === updatedProject._id
          ? updatedProject
          : project
      )
    );

    setCommissionHistoryRefreshKey(
      (current) => current + 1
    );
  };

  const updateRegistrationStatus = async (
    type,
    id,
    action
  ) => {
    if (actionKey) {
      return;
    }

    const key = `${type}-${id}-${action}`;

    try {
      setActionKey(key);
      setNotice(null);

      const updatedRecord =
        await adminFetch(
          `/${type}/${id}/${action}`,
          {
            method: "PUT",
          }
        );

      if (type === "diaspora") {
        replaceDiasporaRecord(
          updatedRecord
        );
      } else {
        replaceWorkerRecord(
          updatedRecord
        );
      }

      setNotice({
        type: "success",
        title:
          "Registration updated",
        message:
          action === "approve"
            ? "The registration has been approved."
            : "The registration has been rejected.",
      });
    } catch (requestError) {
      setNotice({
        type: "error",
        title:
          "Registration update failed",
        message:
          requestError.message ||
          `Unable to ${action} the registration.`,
      });
    } finally {
      setActionKey("");
    }
  };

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

      const updatedRecord =
        await adminFetch(
          `/${type}/${id}/pay`,
          {
            method: "PUT",
          }
        );

      if (type === "diaspora") {
        replaceDiasporaRecord(
          updatedRecord
        );
      } else {
        replaceWorkerRecord(
          updatedRecord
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

  const approvePaymentRequest = async (
    projectId,
    requestId
  ) => {
    const key =
      `payment-${projectId}-${requestId}-approve`;

    if (actionKey) {
      return;
    }

    try {
      setActionKey(key);
      setNotice(null);

      const updatedProject =
        await adminFetch(
          `/projects/${projectId}/approve-payment/${requestId}`,
          {
            method: "PUT",
          }
        );

      replaceProjectRecord(
        updatedProject
      );

      setNotice({
        type: "success",
        title:
          "Payment request approved",
        message:
          "The payment has been added to the project funding records.",
      });
    } catch (requestError) {
      setNotice({
        type: "error",
        title:
          "Payment approval failed",
        message:
          requestError.message ||
          "Unable to approve the payment request.",
      });
    } finally {
      setActionKey("");
    }
  };

  const rejectPaymentRequest = async (
    projectId,
    requestId
  ) => {
    const reason = window.prompt(
      "Enter the reason for rejecting this payment request:"
    );

    if (!reason?.trim() || actionKey) {
      return;
    }

    const key =
      `payment-${projectId}-${requestId}-reject`;

    try {
      setActionKey(key);
      setNotice(null);

      const updatedProject =
        await adminFetch(
          `/projects/${projectId}/reject-payment/${requestId}`,
          {
            method: "PUT",
            body: JSON.stringify({
              reason: reason.trim(),
            }),
          }
        );

      replaceProjectRecord(
        updatedProject
      );

      setNotice({
        type: "success",
        title:
          "Payment request rejected",
        message:
          "The rejection reason is now visible in the client portal.",
      });
    } catch (requestError) {
      setNotice({
        type: "error",
        title:
          "Payment rejection failed",
        message:
          requestError.message ||
          "Unable to reject the payment request.",
      });
    } finally {
      setActionKey("");
    }
  };

  const paymentRequests = useMemo(
    () =>
      projects.flatMap((project) =>
        (project.paymentRequests || []).map(
          (request) => ({
            project,
            request,
          })
        )
      ),
    [projects]
  );

  const pendingPaymentRequests =
    useMemo(
      () =>
        paymentRequests.filter(
          ({ request }) =>
            request.status === "Pending"
        ),
      [paymentRequests]
    );

  const rejectedPaymentRequests =
    useMemo(
      () =>
        paymentRequests.filter(
          ({ request }) =>
            request.status === "Rejected"
        ),
      [paymentRequests]
    );

  const filteredDiaspora = useMemo(
    () =>
      filterRegistrations(
        diaspora,
        searchTerm,
        statusFilter,
        [
          "fullName",
          "email",
          "phone",
          "country",
          "city",
        ]
      ),
    [diaspora, searchTerm, statusFilter]
  );

  const filteredWorkers = useMemo(
    () =>
      filterRegistrations(
        workers,
        searchTerm,
        statusFilter,
        [
          "fullName",
          "email",
          "phone",
          "profession",
          "region",
          "city",
        ]
      ),
    [workers, searchTerm, statusFilter]
  );

  const dashboardSummary = useMemo(
    () => {
      const pendingClients =
        diaspora.filter(
          (person) =>
            person.status === "Pending"
        ).length;

      const approvedClients =
        diaspora.filter(
          (person) =>
            person.status === "Approved"
        ).length;

      const pendingWorkers =
        workers.filter(
          (worker) =>
            worker.status === "Pending"
        ).length;

      const approvedWorkers =
        workers.filter(
          (worker) =>
            worker.status === "Approved"
        ).length;

      const activeProjects =
        projects.filter((project) => {
          const progress =
            Number(project.progress) || 0;

          return (
            progress > 0 &&
            progress < 100
          );
        }).length;

      const completedProjects =
        projects.filter(
          (project) =>
            project.projectStatus ===
              "Completed" ||
            Number(project.progress) ===
              100
        ).length;

      return {
        pendingClients,
        approvedClients,
        pendingWorkers,
        approvedWorkers,
        activeProjects,
        completedProjects,
        totalRegistrations:
          diaspora.length +
          workers.length,
        pendingApprovals:
          pendingClients +
          pendingWorkers,
        pendingPaymentRequests:
          pendingPaymentRequests.length,
      };
    }, [
      diaspora,
      workers,
      projects,
      pendingPaymentRequests.length,
    ]
  );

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
    navigate("/admin/login", {
      replace: true,
    });
  };

  const currentSection =
    SECTIONS.find(
      (section) =>
        section.id === activeSection
    ) || SECTIONS[0];

  const adminName =
    admin?.fullName ||
    "Administrator";

  const adminInitial =
    adminName
      .trim()
      .charAt(0)
      .toUpperCase() || "A";

  if (loading) {
    return <AdminDashboardSkeleton />;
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
            {SECTIONS.map((section) => (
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
                    : section.id ===
                        "payments"
                      ? dashboardSummary.pendingPaymentRequests
                      : null
                }
                onClick={() =>
                  switchSection(section.id)
                }
              />
            ))}
          </div>
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 font-black">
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

          <button
            type="button"
            onClick={handleAdminLogout}
            className="w-full rounded-xl border border-white/10 px-4 py-3 text-sm font-bold text-slate-300 hover:bg-red-500/10 hover:text-red-300"
          >
            Sign out
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <MobileNavigation
          activeSection={activeSection}
          pendingApprovals={
            dashboardSummary.pendingApprovals
          }
          pendingPayments={
            dashboardSummary.pendingPaymentRequests
          }
          onSelect={switchSection}
          onClose={() =>
            setMobileMenuOpen(false)
          }
        />
      )}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
          <div className="flex min-h-20 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setMobileMenuOpen(true)
                }
                aria-label="Open navigation"
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 lg:hidden"
              >
                ☰
              </button>

              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">
                  Administration
                </p>
                <h1 className="truncate text-xl font-black">
                  {currentSection.label}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                loadDashboardData()
              }
              disabled={refreshing}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold disabled:opacity-50"
            >
              {refreshing
                ? "Refreshing..."
                : "Refresh"}
            </button>
          </div>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8">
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
              refreshing={refreshing}
              onRetry={() =>
                loadDashboardData()
              }
            />
          )}

          {actionKey && (
            <div className="mb-5 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-blue-700">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700" />
              <p className="text-sm font-bold">
                Updating records…
              </p>
            </div>
          )}

          {activeSection ===
            "overview" && (
            <OverviewSection
              adminName={adminName}
              summary={dashboardSummary}
              projects={projects}
              paymentRequests={
                pendingPaymentRequests
              }
              commissionHistoryRefreshKey={
                commissionHistoryRefreshKey
              }
              onNavigate={switchSection}
            />
          )}

          {activeSection ===
            "projects" && (
            <WorkspaceSection
              eyebrow="Project operations"
              title="Construction projects"
              description="Create projects, assign workers, manage progress and review construction records."
              count={projects.length}
              countLabel={
                projects.length === 1
                  ? "project"
                  : "projects"
              }
            >
              <ProjectManagement
                diaspora={diaspora}
                workers={workers}
                projects={projects}
                setProjects={setProjects}
              />
            </WorkspaceSection>
          )}

          {activeSection ===
            "payments" && (
            <PaymentRequestsSection
              pendingRequests={
                pendingPaymentRequests
              }
              rejectedRequests={
                rejectedPaymentRequests
              }
              actionKey={actionKey}
              onApprove={
                approvePaymentRequest
              }
              onReject={
                rejectPaymentRequest
              }
            />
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
              searchTerm={searchTerm}
              setSearchTerm={setSearchTerm}
              statusFilter={statusFilter}
              setStatusFilter={
                setStatusFilter
              }
              clearFilters={() => {
                setSearchTerm("");
                setStatusFilter("All");
              }}
              summary={dashboardSummary}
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
              approveDiaspora={(id) =>
                updateRegistrationStatus(
                  "diaspora",
                  id,
                  "approve"
                )
              }
              rejectDiaspora={(id) =>
                updateRegistrationStatus(
                  "diaspora",
                  id,
                  "reject"
                )
              }
              approveWorker={(id) =>
                updateRegistrationStatus(
                  "workers",
                  id,
                  "approve"
                )
              }
              rejectWorker={(id) =>
                updateRegistrationStatus(
                  "workers",
                  id,
                  "reject"
                )
              }
              markPaid={markPaid}
            />
          )}
        </main>
      </div>

      <DiasporaDetailsModal
        selectedPerson={selectedPerson}
        setSelectedPerson={
          setSelectedPerson
        }
      />

      <WorkerDetailsModal
        selectedWorker={selectedWorker}
        setSelectedWorker={
          setSelectedWorker
        }
      />
    </div>
  );
}

function OverviewSection({
  adminName,
  summary,
  projects,
  paymentRequests,
  commissionHistoryRefreshKey,
  onNavigate,
}) {
  const firstName =
    adminName.trim().split(/\s+/)[0] ||
    "Administrator";

  return (
    <div className="space-y-7">
      <section className="rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 px-6 py-8 text-white shadow-xl">
        <div className="grid gap-8 xl:grid-cols-[1fr_auto] xl:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-100">
              Administration overview
            </p>
            <h2 className="mt-4 text-3xl font-black sm:text-4xl">
              Welcome back, {firstName}.
            </h2>
            <p className="mt-4 max-w-2xl text-slate-300">
              Review registrations, projects,
              payment requests and support
              enquiries from one workspace.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onNavigate("payments")
            }
            className="rounded-2xl border border-white/10 bg-white/10 p-5 text-left"
          >
            <p className="text-sm text-slate-300">
              Payment requests awaiting review
            </p>
            <p className="mt-2 text-4xl font-black">
              {summary.pendingPaymentRequests}
            </p>
            <p className="mt-3 text-sm font-bold text-amber-300">
              Open payment review →
            </p>
          </button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total registrations"
          value={summary.totalRegistrations}
          detail="Clients and workers"
          colour="blue"
        />
        <MetricCard
          label="Pending approvals"
          value={summary.pendingApprovals}
          detail="Requires review"
          colour="amber"
        />
        <MetricCard
          label="Active projects"
          value={summary.activeProjects}
          detail={`${projects.length} total projects`}
          colour="green"
        />
        <MetricCard
          label="Payment requests"
          value={summary.pendingPaymentRequests}
          detail="Awaiting Admin review"
          colour="red"
        />
      </section>

      {paymentRequests.length > 0 && (
        <SectionCard
          title="Payment requests requiring action"
          description="Approve or reject submitted project funding details."
        >
          <div className="space-y-3">
            {paymentRequests
              .slice(0, 3)
              .map(({ project, request }) => (
                <button
                  key={request._id}
                  type="button"
                  onClick={() =>
                    onNavigate("payments")
                  }
                  className="flex w-full flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-left sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-black text-slate-950">
                      {project.projectName}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {project.client?.fullName ||
                        "No client assigned"}
                      {" · "}
                      {request.method}
                      {" · "}
                      {request.reference}
                    </p>
                  </div>
                  <p className="text-lg font-black text-red-700">
                    {formatCurrency(
                      request.amount
                    )}
                  </p>
                </button>
              ))}
          </div>
        </SectionCard>
      )}

      <section className="grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1.25fr)_minmax(460px,0.75fr)]">
        <SectionCard
          title="Financial summary"
          description="Project budgets, payments, expenses and commission records."
        >
          <FinancialSummaryDashboard
            refreshKey={
              commissionHistoryRefreshKey
            }
          />
        </SectionCard>

        <SectionCard
          title="Commission history"
          description="Recent commission payment records."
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

function PaymentRequestsSection({
  pendingRequests,
  rejectedRequests,
  actionKey,
  onApprove,
  onReject,
}) {
  return (
    <WorkspaceSection
      eyebrow="Project funding"
      title="Payment requests"
      description="Review transaction details submitted by clients, then approve or reject each request."
      count={pendingRequests.length}
      countLabel="pending"
    >
      <PaymentRequestList
        title="Pending payment requests"
        description="These submissions have not yet been added to confirmed project payments."
        requests={pendingRequests}
        emptyMessage="There are no pending payment requests."
        actionKey={actionKey}
        onApprove={onApprove}
        onReject={onReject}
        showActions
      />

      <div className="mt-10 border-t border-slate-200 pt-8">
        <PaymentRequestList
          title="Rejected payment requests"
          description="Rejected requests remain visible with the reason supplied by the administrator."
          requests={rejectedRequests}
          emptyMessage="There are no rejected payment requests."
          actionKey={actionKey}
          onApprove={onApprove}
          onReject={onReject}
        />
      </div>
    </WorkspaceSection>
  );
}

function PaymentRequestList({
  title,
  description,
  requests,
  emptyMessage,
  actionKey,
  onApprove,
  onReject,
  showActions = false,
}) {
  return (
    <section>
      <div className="mb-5">
        <h3 className="text-xl font-black">
          {title}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>
      </div>

      {requests.length ? (
        <div className="space-y-4">
          {requests.map(
            ({ project, request }) => {
              const approveKey =
                `payment-${project._id}-${request._id}-approve`;
              const rejectKey =
                `payment-${project._id}-${request._id}-reject`;

              return (
                <article
                  key={request._id}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-5"
                >
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                    <RequestDetail
                      label="Project"
                      value={
                        project.projectName
                      }
                    />
                    <RequestDetail
                      label="Client"
                      value={
                        project.client
                          ?.fullName ||
                        "No client assigned"
                      }
                    />
                    <RequestDetail
                      label="Amount"
                      value={formatCurrency(
                        request.amount
                      )}
                    />
                    <RequestDetail
                      label="Method"
                      value={
                        request.method ||
                        "Not specified"
                      }
                    />
                    <RequestDetail
                      label="Reference"
                      value={
                        request.reference ||
                        "Not provided"
                      }
                    />
                    <RequestDetail
                      label="Submitted"
                      value={formatDate(
                        request.createdAt ||
                          request.date
                      )}
                    />
                  </div>

                  {request.rejectionReason && (
                    <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                      <strong>
                        Rejection reason:
                      </strong>{" "}
                      {request.rejectionReason}
                    </div>
                  )}

                  {showActions && (
                    <div className="mt-5 flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          onReject(
                            project._id,
                            request._id
                          )
                        }
                        disabled={Boolean(
                          actionKey
                        )}
                        className="rounded-xl bg-red-600 px-5 py-3 font-bold text-white disabled:opacity-50"
                      >
                        {actionKey ===
                        rejectKey
                          ? "Rejecting..."
                          : "Reject"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onApprove(
                            project._id,
                            request._id
                          )
                        }
                        disabled={Boolean(
                          actionKey
                        )}
                        className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white disabled:opacity-50"
                      >
                        {actionKey ===
                        approveKey
                          ? "Approving..."
                          : "Approve payment"}
                      </button>
                    </div>
                  )}
                </article>
              );
            }
          )}
        </div>
      ) : (
        <EmptyState
          title="Nothing to review"
          description={emptyMessage}
        />
      )}
    </section>
  );
}

function RequestDetail({
  label,
  value,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-2 break-all font-black text-slate-900">
        {value}
      </p>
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
      count={summary.pendingApprovals}
      countLabel="pending"
    >
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Pending clients"
          value={summary.pendingClients}
          colour="amber"
        />
        <MetricCard
          label="Approved clients"
          value={summary.approvedClients}
          colour="blue"
        />
        <MetricCard
          label="Pending workers"
          value={summary.pendingWorkers}
          colour="red"
        />
        <MetricCard
          label="Approved workers"
          value={summary.approvedWorkers}
          colour="green"
        />
      </div>

      <div className="mb-5 flex rounded-xl border border-slate-200 bg-slate-50 p-1">
        <button
          type="button"
          onClick={() =>
            setRegistrationType(
              "clients"
            )
          }
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-bold ${
            registrationType ===
            "clients"
              ? "bg-white text-blue-700 shadow-sm"
              : "text-slate-500"
          }`}
        >
          Diaspora clients
        </button>

        <button
          type="button"
          onClick={() =>
            setRegistrationType(
              "workers"
            )
          }
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-bold ${
            registrationType ===
            "workers"
              ? "bg-white text-emerald-700 shadow-sm"
              : "text-slate-500"
          }`}
        >
          Workers
        </button>
      </div>

      <div className="mb-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <SearchFilters
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          statusFilter={statusFilter}
          setStatusFilter={
            setStatusFilter
          }
          clearFilters={clearFilters}
        />
      </div>

      <div className="overflow-x-auto">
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
            markPaid={markPaid}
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
            markPaid={markPaid}
          />
        )}
      </div>
    </WorkspaceSection>
  );
}

function filterRegistrations(
  records,
  searchTerm,
  statusFilter,
  fields
) {
  const query =
    searchTerm.trim().toLowerCase();

  return records.filter((record) => {
    const matchesSearch =
      !query ||
      fields.some((field) =>
        String(record[field] || "")
          .toLowerCase()
          .includes(query)
      );

    const matchesStatus =
      statusFilter === "All" ||
      record.status === statusFilter ||
      (statusFilter === "Paid" &&
        record.feePaid) ||
      (statusFilter === "Unpaid" &&
        !record.feePaid);

    return (
      matchesSearch && matchesStatus
    );
  });
}

function AdminBrand() {
  return (
    <div className="border-b border-white/10 px-6 py-6">
      <Link
        to="/"
        className="flex items-center gap-3"
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400 font-black text-slate-950">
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
      className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left ${
        active
          ? "bg-blue-600 text-white"
          : "text-slate-400 hover:bg-white/5 hover:text-white"
      }`}
    >
      <span className="flex h-8 w-8 items-center justify-center">
        {section.icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">
          {section.label}
        </span>
        <span className="block truncate text-xs opacity-70">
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
  pendingPayments,
  onSelect,
  onClose,
}) {
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        onClick={onClose}
        aria-label="Close navigation"
        className="absolute inset-0 bg-slate-950/70"
      />
      <aside className="relative h-full w-[min(88vw,340px)] bg-slate-950 p-4 text-white">
        <div className="mb-6 flex items-center justify-between">
          <p className="font-black">
            GoBuild Ghana
          </p>
          <button
            type="button"
            onClick={onClose}
            className="p-2"
          >
            ✕
          </button>
        </div>
        <div className="space-y-2">
          {SECTIONS.map((section) => (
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
                  : section.id ===
                      "payments"
                    ? pendingPayments
                    : null
              }
              onClick={() =>
                onSelect(section.id)
              }
            />
          ))}
        </div>
      </aside>
    </div>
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
          <h2 className="mt-1 text-3xl font-black">
            {title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            {description}
          </p>
        </div>
        {Number.isFinite(count) && (
          <span className="w-fit rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-bold text-blue-700">
            {count} {countLabel}
          </span>
        )}
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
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
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5">
        <h2 className="text-xl font-black">
          {title}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>
      </div>
      {children}
    </section>
  );
}

function MetricCard({
  label,
  value,
  detail,
  colour,
}) {
  const styles = {
    blue:
      "border-blue-200 bg-blue-50 text-blue-800",
    amber:
      "border-amber-200 bg-amber-50 text-amber-800",
    green:
      "border-emerald-200 bg-emerald-50 text-emerald-800",
    red:
      "border-red-200 bg-red-50 text-red-800",
  };

  return (
    <article
      className={`rounded-2xl border p-5 ${styles[colour]}`}
    >
      <p className="text-sm font-bold">
        {label}
      </p>
      <p className="mt-2 text-3xl font-black">
        {value}
      </p>
      {detail && (
        <p className="mt-1 text-xs opacity-80">
          {detail}
        </p>
      )}
    </article>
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
      role={success ? "status" : "alert"}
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
    <div className="min-h-screen animate-pulse bg-slate-100 p-8">
      <div className="mx-auto h-72 max-w-7xl rounded-3xl bg-slate-300" />
    </div>
  );
}