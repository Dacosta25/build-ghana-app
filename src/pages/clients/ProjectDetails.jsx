import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

const SERVER_URL =
  API_URL.replace(/\/api\/?$/, "");

const PAYMENT_METHODS = [
  "Bank Transfer",
  "Mobile Money",
  "Card Payment",
  "Other",
];

const clampProgress = (value) =>
  Math.min(
    Math.max(
      Number(value) || 0,
      0
    ),
    100
  );

const formatCurrency = (value) =>
  new Intl.NumberFormat(
    "en-GH",
    {
      style: "currency",
      currency: "GHS",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  ).format(
    Number(value) || 0
  );

const formatDate = (
  value,
  includeTime = false
) => {
  if (!value) {
    return "Not available";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "Not available";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    includeTime
      ? {
          dateStyle: "medium",
          timeStyle: "short",
        }
      : {
          dateStyle: "medium",
        }
  ).format(date);
};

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

const getStatusStyles = (
  status
) => {
  const cleanStatus =
    String(
      status ||
      "Not Started"
    ).toLowerCase();

  if (
    cleanStatus.includes(
      "complete"
    ) ||
    cleanStatus === "approved" ||
    cleanStatus === "paid"
  ) {
    return {
      badge:
        "border-emerald-200 bg-emerald-50 text-emerald-700",
      dot:
        "bg-emerald-500",
    };
  }

  if (
    cleanStatus.includes(
      "progress"
    ) ||
    cleanStatus.includes(
      "active"
    )
  ) {
    return {
      badge:
        "border-blue-200 bg-blue-50 text-blue-700",
      dot:
        "bg-blue-500",
    };
  }

  if (
    cleanStatus.includes(
      "pending"
    ) ||
    cleanStatus.includes(
      "hold"
    )
  ) {
    return {
      badge:
        "border-amber-200 bg-amber-50 text-amber-700",
      dot:
        "bg-amber-500",
    };
  }

  if (
    cleanStatus.includes(
      "reject"
    ) ||
    cleanStatus.includes(
      "cancel"
    )
  ) {
    return {
      badge:
        "border-red-200 bg-red-50 text-red-700",
      dot:
        "bg-red-500",
    };
  }

  return {
    badge:
      "border-slate-200 bg-slate-50 text-slate-700",
    dot:
      "bg-slate-400",
  };
};

const normaliseProject = (
  data
) => {
  if (
    data?.project &&
    typeof data.project ===
      "object"
  ) {
    return data.project;
  }

  return data;
};

export default function ProjectDetails() {
  const { id } =
    useParams();

  const navigate =
    useNavigate();

  const [project, setProject] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [error, setError] =
    useState("");

  const [
    refreshKey,
    setRefreshKey,
  ] = useState(0);

  const [
    selectedPhoto,
    setSelectedPhoto,
  ] = useState("");

  const [
    showPaymentModal,
    setShowPaymentModal,
  ] = useState(false);

  const [
    paymentAmount,
    setPaymentAmount,
  ] = useState("");

  const [
    paymentMethod,
    setPaymentMethod,
  ] = useState("");

  const [
    paymentReference,
    setPaymentReference,
  ] = useState("");

  const [
    paymentErrors,
    setPaymentErrors,
  ] = useState({});

  const [
    paymentMessage,
    setPaymentMessage,
  ] = useState("");

  const [
    submittingPayment,
    setSubmittingPayment,
  ] = useState(false);

  useEffect(() => {
    const controller =
      new AbortController();

    const fetchProject =
      async () => {
        if (!id) {
          setProject(null);
          setError(
            "No project ID was provided."
          );
          setLoading(false);
          return;
        }

        try {
          setLoading(true);
          setError("");

          const token =
            localStorage.getItem(
              "token"
            );

          if (!token) {
            navigate(
              "/login",
              {
                replace: true,
              }
            );

            return;
          }

          const response =
            await fetch(
              `${API_URL}/projects/client/project/${id}`,
              {
                method: "GET",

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
            if (
              response.status ===
                401 ||
              response.status ===
                403
            ) {
              clearClientSession();

              navigate(
                "/login",
                {
                  replace: true,
                }
              );

              return;
            }

            throw new Error(
              data.message ||
                "Unable to load the project."
            );
          }

          setProject(
            normaliseProject(
              data
            )
          );
        } catch (requestError) {
          if (
            requestError.name ===
            "AbortError"
          ) {
            return;
          }

          console.error(
            "Project fetch error:",
            requestError
          );

          setProject(null);

          setError(
            requestError.message ||
              "Unable to load the project."
          );
        } finally {
          if (
            !controller.signal
              .aborted
          ) {
            setLoading(false);
          }
        }
      };

    fetchProject();

    return () => {
      controller.abort();
    };
  }, [
    id,
    navigate,
    refreshKey,
  ]);

  const financialSummary =
    useMemo(() => {
      const expenses =
        Array.isArray(
          project?.expenses
        )
          ? project.expenses
          : [];

      const payments =
        Array.isArray(
          project?.payments
        )
          ? project.payments
          : [];

      const totalExpenses =
        expenses.reduce(
          (
            total,
            expense
          ) =>
            total +
            (
              Number(
                expense.amount
              ) || 0
            ),
          0
        );

      const totalPayments =
        payments.reduce(
          (
            total,
            payment
          ) =>
            total +
            (
              Number(
                payment.amount
              ) || 0
            ),
          0
        );

      const budget =
        Number(
          project?.budget
        ) || 0;

      return {
        expenses,
        payments,
        totalExpenses,
        totalPayments,
        budget,
        remainingBudget:
          Math.max(
            budget -
              totalExpenses,
            0
          ),
        fundingBalance:
          totalPayments -
          totalExpenses,
      };
    }, [project]);

  const validatePayment = () => {
    const errors = {};

    const numericAmount =
      Number(paymentAmount);

    const cleanReference =
      paymentReference.trim();

    if (
      !Number.isFinite(
        numericAmount
      ) ||
      numericAmount <= 0
    ) {
      errors.amount =
        "Enter a valid payment amount greater than zero.";
    } else if (
      numericAmount >
      100000000
    ) {
      errors.amount =
        "The payment amount is too large.";
    }

    if (
      !PAYMENT_METHODS.includes(
        paymentMethod
      )
    ) {
      errors.method =
        "Select the payment method used.";
    }

    if (!cleanReference) {
      errors.reference =
        "Payment reference is required.";
    } else if (
      cleanReference.length >
      150
    ) {
      errors.reference =
        "Payment reference cannot exceed 150 characters.";
    }

    return {
      errors,
      numericAmount,
      cleanReference,
    };
  };

  const resetPaymentForm = () => {
    setPaymentAmount("");
    setPaymentMethod("");
    setPaymentReference("");
    setPaymentErrors({});
  };

  const closePaymentModal = () => {
    if (submittingPayment) {
      return;
    }

    setShowPaymentModal(false);
    resetPaymentForm();
  };

  const submitPaymentRequest =
    async (event) => {
      event?.preventDefault();

      if (
        submittingPayment ||
        !project?._id
      ) {
        return;
      }

      const {
        errors,
        numericAmount,
        cleanReference,
      } = validatePayment();

      if (
        Object.keys(errors).length >
        0
      ) {
        setPaymentErrors(
          errors
        );

        return;
      }

      try {
        setSubmittingPayment(
          true
        );

        setPaymentErrors({});
        setPaymentMessage("");

        const token =
          localStorage.getItem(
            "token"
          );

        if (!token) {
          clearClientSession();

          navigate(
            "/login",
            {
              replace: true,
            }
          );

          return;
        }

        const response =
          await fetch(
            `${API_URL}/projects/${project._id}/request-payment`,
            {
              method: "PUT",

              headers: {
                "Content-Type":
                  "application/json",

                Accept:
                  "application/json",

                Authorization:
                  `Bearer ${token}`,
              },

              body: JSON.stringify({
                amount:
                  numericAmount,

                method:
                  paymentMethod,

                reference:
                  cleanReference,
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
            response.status ===
              401 ||
            response.status ===
              403
          ) {
            clearClientSession();

            navigate(
              "/login",
              {
                replace: true,
              }
            );

            return;
          }

          throw new Error(
            data.message ||
              "Unable to submit the payment request."
          );
        }

        setProject(
          normaliseProject(
            data
          )
        );

        setShowPaymentModal(
          false
        );

        resetPaymentForm();

        setPaymentMessage(
          "Payment information was submitted successfully and is awaiting review."
        );
      } catch (requestError) {
        console.error(
          "Submit payment request error:",
          requestError
        );

        setPaymentErrors({
          form:
            requestError.message ||
            "Unable to submit the payment request.",
        });
      } finally {
        setSubmittingPayment(
          false
        );
      }
    };

  const refreshProject = () => {
    setRefreshKey(
      (current) =>
        current + 1
    );
  };

  if (loading) {
    return (
      <ProjectDetailsSkeleton />
    );
  }

  if (
    error ||
    !project
  ) {
    return (
      <ProjectError
        error={
          error ||
          "The project could not be found."
        }
        onRetry={
          refreshProject
        }
        onReturn={() =>
          navigate("/client")
        }
      />
    );
  }

  const progress =
    clampProgress(
      project.progress
    );

  const status =
    project.projectStatus ||
    "Not Started";

  const statusStyles =
    getStatusStyles(status);

  const assignedWorkers =
    Array.isArray(
      project.assignedWorkers
    )
      ? project.assignedWorkers
      : [];

  const projectPhotos =
    Array.isArray(
      project.projectPhotos
    )
      ? project.projectPhotos
      : [];

  const updates =
    Array.isArray(
      project.updates
    )
      ? project.updates
      : [];

  const paymentRequests =
    Array.isArray(
      project.paymentRequests
    )
      ? project.paymentRequests
      : [];

  const notifications =
    Array.isArray(
      project.notifications
    )
      ? project.notifications
      : [];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/client"
              className="flex h-11 w-11 flex-none items-center justify-center rounded-xl border border-slate-200 text-xl font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              aria-label="Return to client dashboard"
            >
              ←
            </Link>

            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">
                Project details
              </p>

              <h1 className="truncate text-lg font-black text-slate-950 sm:text-xl">
                {project.projectName ||
                  "Construction Project"}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={
              refreshProject
            }
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
          >
            Refresh
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {paymentMessage && (
          <div
            role="status"
            className="mb-6 flex items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700"
          >
            <div>
              <p className="font-bold">
                Payment submitted
              </p>

              <p className="mt-1 text-sm">
                {paymentMessage}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setPaymentMessage(
                  ""
                )
              }
              aria-label="Dismiss message"
              className="font-bold"
            >
              ✕
            </button>
          </div>
        )}

        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 px-6 py-8 text-white shadow-xl sm:px-8">
          <div
            aria-hidden="true"
            className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl"
          />

          <div className="relative z-10 grid gap-8 xl:grid-cols-[1fr_auto] xl:items-end">
            <div>
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${statusStyles.badge}`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${statusStyles.dot}`}
                />

                {status}
              </span>

              <h2 className="mt-5 max-w-3xl text-3xl font-black leading-tight sm:text-4xl">
                {project.projectName ||
                  "Construction Project"}
              </h2>

              <p className="mt-3 max-w-2xl text-slate-300">
                {project.projectLocation ||
                  "Project location has not been specified."}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <InfoPill
                  label="Project type"
                  value={
                    project.projectType ||
                    "Not specified"
                  }
                />

                <InfoPill
                  label="Assigned workers"
                  value={
                    assignedWorkers.length
                  }
                />

                <InfoPill
                  label="Site photographs"
                  value={
                    projectPhotos.length
                  }
                />
              </div>
            </div>

            <div className="min-w-64 rounded-2xl border border-white/10 bg-white/10 p-5 backdrop-blur-sm">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-sm text-slate-300">
                    Project progress
                  </p>

                  <p className="mt-1 text-4xl font-black">
                    {progress}%
                  </p>
                </div>

                <span className="text-sm text-slate-300">
                  Complete
                </span>
              </div>

              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                  style={{
                    width: `${progress}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            label="Progress"
            value={`${progress}%`}
            icon="◉"
            colour="blue"
          />

          <SummaryCard
            label="Workers"
            value={
              assignedWorkers.length
            }
            icon="♟"
            colour="purple"
          />

          <SummaryCard
            label="Photos"
            value={
              projectPhotos.length
            }
            icon="▧"
            colour="amber"
          />

          <SummaryCard
            label="Expenses"
            value={formatCurrency(
              financialSummary.totalExpenses
            )}
            icon="↗"
            colour="red"
            compact
          />

          <SummaryCard
            label="Total paid"
            value={formatCurrency(
              financialSummary.totalPayments
            )}
            icon="✓"
            colour="green"
            compact
          />
        </section>

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.7fr_1fr]">
          <div className="space-y-6">
            <Panel
              title="Project overview"
              description="Core information and current project position."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailItem
                  label="Status"
                  value={status}
                />

                <DetailItem
                  label="Project type"
                  value={
                    project.projectType ||
                    "Not specified"
                  }
                />

                <DetailItem
                  label="Location"
                  value={
                    project.projectLocation ||
                    "Not specified"
                  }
                />

                <DetailItem
                  label="Project budget"
                  value={formatCurrency(
                    financialSummary.budget
                  )}
                />

                <DetailItem
                  label="Expenses recorded"
                  value={formatCurrency(
                    financialSummary.totalExpenses
                  )}
                />

                <DetailItem
                  label="Remaining budget"
                  value={formatCurrency(
                    financialSummary.remainingBudget
                  )}
                />
              </div>

              <div className="mt-5 rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Project notes
                </p>

                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                  {project.notes ||
                    "No project notes have been added yet."}
                </p>
              </div>
            </Panel>

            <Panel
              title="Project photographs"
              description="Site images and visual construction updates."
              count={
                projectPhotos.length
              }
            >
              {projectPhotos.length >
              0 ? (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                  {projectPhotos.map(
                    (
                      photo,
                      index
                    ) => (
                      <button
                        key={`${photo}-${index}`}
                        type="button"
                        onClick={() =>
                          setSelectedPhoto(
                            getImageUrl(
                              photo
                            )
                          )
                        }
                        className="group relative overflow-hidden rounded-2xl bg-slate-100"
                      >
                        <img
                          src={getImageUrl(
                            photo
                          )}
                          alt={`${project.projectName || "Project"} site update ${index + 1}`}
                          loading="lazy"
                          className="h-40 w-full object-cover transition duration-300 group-hover:scale-105 sm:h-52"
                        />

                        <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pb-3 pt-8 text-left text-xs font-bold text-white">
                          View photograph{" "}
                          {index + 1}
                        </span>
                      </button>
                    )
                  )}
                </div>
              ) : (
                <EmptyState
                  icon="▧"
                  title="No photographs yet"
                  description="Site photographs will appear here after they are uploaded."
                />
              )}
            </Panel>

            <Panel
              title="Project timeline"
              description="Recorded milestones and progress updates."
              count={
                updates.length
              }
            >
              {updates.length > 0 ? (
                <div className="space-y-0">
                  {updates.map(
                    (
                      update,
                      index
                    ) => (
                      <div
                        key={
                          update._id ||
                          `${update.title}-${index}`
                        }
                        className="relative flex gap-4 pb-8 last:pb-0"
                      >
                        {index <
                          updates.length -
                            1 && (
                          <span className="absolute left-[17px] top-9 h-[calc(100%-24px)] w-px bg-slate-200" />
                        )}

                        <span className="relative z-10 mt-1 flex h-9 w-9 flex-none items-center justify-center rounded-full bg-blue-600 text-xs font-black text-white">
                          {index + 1}
                        </span>

                        <div className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <h3 className="font-black text-slate-900">
                              {update.title ||
                                "Project update"}
                            </h3>

                            <time className="text-xs font-medium text-slate-500">
                              {formatDate(
                                update.date
                              )}
                            </time>
                          </div>

                          <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                            {update.description ||
                              "No description was provided."}
                          </p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <EmptyState
                  icon="◉"
                  title="No timeline updates yet"
                  description="Project milestones and progress reports will appear here."
                />
              )}
            </Panel>

            <Panel
              title="Assigned workers"
              description="Construction professionals currently assigned to this project."
              count={
                assignedWorkers.length
              }
            >
              {assignedWorkers.length >
              0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {assignedWorkers.map(
                    (
                      worker,
                      index
                    ) => (
                      <div
                        key={
                          worker._id ||
                          `${worker.fullName}-${index}`
                        }
                        className="flex items-center gap-4 rounded-2xl border border-slate-200 p-4"
                      >
                        <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-emerald-100 font-black text-emerald-700">
                          {String(
                            worker.fullName ||
                              "W"
                          )
                            .charAt(0)
                            .toUpperCase()}
                        </span>

                        <div className="min-w-0">
                          <p className="truncate font-black text-slate-900">
                            {worker.fullName ||
                              "Assigned worker"}
                          </p>

                          <p className="mt-1 truncate text-sm text-slate-500">
                            {worker.profession ||
                              "Construction professional"}
                          </p>
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <EmptyState
                  icon="♟"
                  title="No workers assigned"
                  description="Approved workers assigned to the project will appear here."
                />
              )}
            </Panel>

            <Panel
              title="Project expenses"
              description="Recorded project expenditure and cost breakdown."
              count={
                financialSummary
                  .expenses.length
              }
            >
              {financialSummary
                .expenses.length >
              0 ? (
                <>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-500">
                          <th className="pb-3 pr-4 font-bold">
                            Description
                          </th>

                          <th className="pb-3 pr-4 font-bold">
                            Date
                          </th>

                          <th className="pb-3 text-right font-bold">
                            Amount
                          </th>
                        </tr>
                      </thead>

                      <tbody>
                        {financialSummary.expenses.map(
                          (
                            expense,
                            index
                          ) => (
                            <tr
                              key={
                                expense._id ||
                                `${expense.description}-${index}`
                              }
                              className="border-b border-slate-100 last:border-0"
                            >
                              <td className="py-4 pr-4 font-medium text-slate-800">
                                {expense.description ||
                                  "Project expense"}
                              </td>

                              <td className="py-4 pr-4 text-slate-500">
                                {formatDate(
                                  expense.date ||
                                    expense.createdAt
                                )}
                              </td>

                              <td className="py-4 text-right font-black text-slate-900">
                                {formatCurrency(
                                  expense.amount
                                )}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-950 p-4 text-white">
                    <span className="font-bold">
                      Total expenses
                    </span>

                    <span className="text-xl font-black">
                      {formatCurrency(
                        financialSummary.totalExpenses
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <EmptyState
                  icon="↗"
                  title="No expenses recorded"
                  description="Approved project expenses will appear here."
                />
              )}
            </Panel>

            <Panel
              title="Project payments"
              description="Payments recorded against this construction project."
              count={
                financialSummary
                  .payments.length
              }
            >
              {financialSummary
                .payments.length >
              0 ? (
                <>
                  <div className="space-y-3">
                    {financialSummary.payments.map(
                      (
                        payment,
                        index
                      ) => (
                        <div
                          key={
                            payment._id ||
                            `${payment.reference}-${index}`
                          }
                          className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div>
                            <p className="font-black text-slate-900">
                              {payment.method ||
                                "Payment"}
                            </p>

                            <p className="mt-1 text-sm text-slate-500">
                              {payment.reference ||
                                "No reference"}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              {formatDate(
                                payment.date ||
                                  payment.createdAt
                              )}
                            </p>
                          </div>

                          <p className="text-lg font-black text-emerald-700">
                            {formatCurrency(
                              payment.amount
                            )}
                          </p>
                        </div>
                      )
                    )}
                  </div>

                  <div className="mt-4 flex items-center justify-between rounded-2xl bg-emerald-600 p-4 text-white">
                    <span className="font-bold">
                      Total paid
                    </span>

                    <span className="text-xl font-black">
                      {formatCurrency(
                        financialSummary.totalPayments
                      )}
                    </span>
                  </div>
                </>
              ) : (
                <EmptyState
                  icon="✓"
                  title="No payments recorded"
                  description="Confirmed project payments will appear here."
                />
              )}
            </Panel>
          </div>

          <aside className="space-y-6">
            <Panel
              title="Financial summary"
              description="A quick view of project funding."
            >
              <div className="space-y-3">
                <FinancialRow
                  label="Project budget"
                  value={formatCurrency(
                    financialSummary.budget
                  )}
                />

                <FinancialRow
                  label="Total paid"
                  value={formatCurrency(
                    financialSummary.totalPayments
                  )}
                  valueClass="text-emerald-700"
                />

                <FinancialRow
                  label="Total expenses"
                  value={formatCurrency(
                    financialSummary.totalExpenses
                  )}
                  valueClass="text-red-700"
                />

                <FinancialRow
                  label="Remaining budget"
                  value={formatCurrency(
                    financialSummary.remainingBudget
                  )}
                  valueClass="text-blue-700"
                />

                <FinancialRow
                  label="Funding balance"
                  value={formatCurrency(
                    financialSummary.fundingBalance
                  )}
                  valueClass={
                    financialSummary.fundingBalance <
                    0
                      ? "text-red-700"
                      : "text-emerald-700"
                  }
                />
              </div>
            </Panel>

            <Panel
              title="Project funding"
              description="Transfer details for approved project funding."
            >
              <div className="space-y-4">
                <DetailItem
                  label="Bank"
                  value="Ecobank Ghana"
                />

                <DetailItem
                  label="Account name"
                  value="GoBuild Ghana Ltd"
                />

                <DetailItem
                  label="Account number"
                  value="1234567890"
                />

                <DetailItem
                  label="SWIFT code"
                  value="ECOCGHAC"
                />
              </div>

              <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4">
                <p className="text-sm font-bold text-blue-900">
                  Payment reference
                </p>

                <p className="mt-1 text-sm leading-6 text-blue-800">
                  Use the project name as the payment
                  reference so the transfer can be
                  matched correctly.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPaymentErrors(
                    {}
                  );

                  setShowPaymentModal(
                    true
                  );
                }}
                className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white transition hover:bg-emerald-700 focus:outline-none focus:ring-4 focus:ring-emerald-200"
              >
                Submit payment details
              </button>
            </Panel>

            <Panel
              title="Payment submissions"
              description="Payment information waiting for review."
              count={
                paymentRequests.length
              }
            >
              {paymentRequests.length >
              0 ? (
                <div className="space-y-3">
                  {paymentRequests.map(
                    (
                      request,
                      index
                    ) => (
                      <PaymentRequestCard
                        key={
                          request._id ||
                          `${request.reference}-${index}`
                        }
                        request={
                          request
                        }
                      />
                    )
                  )}
                </div>
              ) : (
                <EmptyState
                  icon="£"
                  title="No submissions yet"
                  description="Submitted payment information will appear here."
                  compact
                />
              )}
            </Panel>

            <Panel
              title="Recent activity"
              description="Latest project notifications."
              count={
                notifications.length
              }
            >
              {notifications.length >
              0 ? (
                <div className="space-y-4">
                  {[...notifications]
                    .reverse()
                    .slice(0, 8)
                    .map(
                      (
                        notification,
                        index
                      ) => (
                        <div
                          key={
                            notification._id ||
                            `${notification.message}-${index}`
                          }
                          className="flex gap-3"
                        >
                          <span className="mt-1 h-2.5 w-2.5 flex-none rounded-full bg-blue-500" />

                          <div>
                            <p className="text-sm leading-6 text-slate-700">
                              {notification.message ||
                                "Project activity recorded."}
                            </p>

                            <p className="mt-1 text-xs text-slate-400">
                              {formatDate(
                                notification.date ||
                                  notification.createdAt,
                                true
                              )}
                            </p>
                          </div>
                        </div>
                      )
                    )}
                </div>
              ) : (
                <EmptyState
                  icon="◉"
                  title="No recent activity"
                  description="New project activity will appear here."
                  compact
                />
              )}
            </Panel>
          </aside>
        </div>
      </main>

      {showPaymentModal && (
        <PaymentModal
          amount={
            paymentAmount
          }
          method={
            paymentMethod
          }
          reference={
            paymentReference
          }
          errors={
            paymentErrors
          }
          submitting={
            submittingPayment
          }
          onAmountChange={(
            value
          ) => {
            setPaymentAmount(
              value
            );

            clearPaymentError(
              "amount",
              setPaymentErrors
            );
          }}
          onMethodChange={(
            value
          ) => {
            setPaymentMethod(
              value
            );

            clearPaymentError(
              "method",
              setPaymentErrors
            );
          }}
          onReferenceChange={(
            value
          ) => {
            setPaymentReference(
              value
            );

            clearPaymentError(
              "reference",
              setPaymentErrors
            );
          }}
          onClose={
            closePaymentModal
          }
          onSubmit={
            submitPaymentRequest
          }
        />
      )}

      {selectedPhoto && (
        <PhotoModal
          photo={
            selectedPhoto
          }
          projectName={
            project.projectName
          }
          onClose={() =>
            setSelectedPhoto("")
          }
        />
      )}
    </div>
  );
}

function clearClientSession() {
  localStorage.removeItem(
    "token"
  );

  localStorage.removeItem(
    "clientId"
  );

  localStorage.removeItem(
    "client"
  );
}

function clearPaymentError(
  fieldName,
  setPaymentErrors
) {
  setPaymentErrors(
    (current) => {
      if (
        !current[fieldName] &&
        !current.form
      ) {
        return current;
      }

      const updated = {
        ...current,
      };

      delete updated[
        fieldName
      ];

      delete updated.form;

      return updated;
    }
  );
}

function InfoPill({
  label,
  value,
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
      <p className="text-xs text-slate-300">
        {label}
      </p>

      <p className="mt-1 font-bold text-white">
        {value}
      </p>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  icon,
  colour,
  compact = false,
}) {
  const styles = {
    blue:
      "bg-blue-50 text-blue-700",
    purple:
      "bg-purple-50 text-purple-700",
    amber:
      "bg-amber-50 text-amber-700",
    red:
      "bg-red-50 text-red-700",
    green:
      "bg-emerald-50 text-emerald-700",
  };

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">
            {label}
          </p>

          <p
            className={`mt-2 truncate font-black text-slate-950 ${
              compact
                ? "text-lg"
                : "text-3xl"
            }`}
          >
            {value}
          </p>
        </div>

        <span
          aria-hidden="true"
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

function Panel({
  title,
  description,
  count,
  children,
}) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-950">
            {title}
          </h2>

          {description && (
            <p className="mt-1 text-sm leading-6 text-slate-500">
              {description}
            </p>
          )}
        </div>

        {Number.isFinite(
          count
        ) && (
          <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-black text-slate-700">
            {count}
          </span>
        )}
      </div>

      {children}
    </section>
  );
}

function DetailItem({
  label,
  value,
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>

      <p className="mt-2 font-bold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function FinancialRow({
  label,
  value,
  valueClass =
    "text-slate-950",
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3">
      <span className="text-sm text-slate-600">
        {label}
      </span>

      <span
        className={`text-right font-black ${valueClass}`}
      >
        {value}
      </span>
    </div>
  );
}

function PaymentRequestCard({
  request,
}) {
  const status =
    request.status ||
    "Pending";

  const styles =
    getStatusStyles(status);

  return (
    <article className="rounded-2xl border border-slate-200 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-black text-slate-950">
            {formatCurrency(
              request.amount
            )}
          </p>

          <p className="mt-1 text-sm text-slate-500">
            {request.method ||
              "Payment method not specified"}
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-bold ${styles.badge}`}
        >
          <span
            className={`h-2 w-2 rounded-full ${styles.dot}`}
          />

          {status}
        </span>
      </div>

      <div className="mt-3 border-t border-slate-100 pt-3">
        <p className="text-xs font-medium text-slate-500">
          Reference
        </p>

        <p className="mt-1 break-all text-sm font-bold text-slate-800">
          {request.reference ||
            "Not provided"}
        </p>
      </div>

      {status ===
        "Rejected" &&
        request.rejectionReason && (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-red-700">
              Rejection reason
            </p>

            <p className="mt-1 text-sm leading-5 text-red-700">
              {
                request.rejectionReason
              }
            </p>
          </div>
        )}
    </article>
  );
}

function EmptyState({
  icon,
  title,
  description,
  compact = false,
}) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-center ${
        compact
          ? "px-4 py-7"
          : "px-6 py-10"
      }`}
    >
      <span
        aria-hidden="true"
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-xl shadow-sm"
      >
        {icon}
      </span>

      <h3 className="mt-4 font-black text-slate-900">
        {title}
      </h3>

      <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">
        {description}
      </p>
    </div>
  );
}

function PaymentModal({
  amount,
  method,
  reference,
  errors,
  submitting,
  onAmountChange,
  onMethodChange,
  onReferenceChange,
  onClose,
  onSubmit,
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
    >
      <button
        type="button"
        aria-label="Close payment dialog"
        onClick={onClose}
        className="absolute inset-0"
      />

      <form
        onSubmit={onSubmit}
        noValidate
        className="relative z-10 w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-600">
              Project funding
            </p>

            <h2
              id="payment-modal-title"
              className="mt-1 text-2xl font-black text-slate-950"
            >
              Submit payment details
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Enter the transfer information so the
              administration team can review and
              confirm the payment.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close payment dialog"
            className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {errors.form && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {errors.form}
          </div>
        )}

        <div className="mt-6">
          <label
            htmlFor="paymentAmount"
            className="mb-2 block text-sm font-bold text-slate-800"
          >
            Amount paid
          </label>

          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-slate-500">
              GH₵
            </span>

            <input
              id="paymentAmount"
              type="number"
              min="0.01"
              max="100000000"
              step="0.01"
              inputMode="decimal"
              value={amount}
              onChange={(event) =>
                onAmountChange(
                  event.target.value
                )
              }
              placeholder="0.00"
              aria-invalid={
                Boolean(
                  errors.amount
                )
              }
              className={`w-full rounded-xl border py-3.5 pl-14 pr-4 outline-none transition focus:ring-4 ${
                errors.amount
                  ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-100"
                  : "border-slate-300 focus:border-emerald-600 focus:ring-emerald-100"
              }`}
            />
          </div>

          {errors.amount && (
            <p className="mt-1.5 text-sm text-red-600">
              {errors.amount}
            </p>
          )}
        </div>

        <div className="mt-5">
          <label
            htmlFor="paymentMethod"
            className="mb-2 block text-sm font-bold text-slate-800"
          >
            Payment method
          </label>

          <select
            id="paymentMethod"
            value={method}
            onChange={(event) =>
              onMethodChange(
                event.target.value
              )
            }
            aria-invalid={
              Boolean(
                errors.method
              )
            }
            className={`w-full rounded-xl border px-4 py-3.5 outline-none transition focus:ring-4 ${
              errors.method
                ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-100"
                : "border-slate-300 focus:border-emerald-600 focus:ring-emerald-100"
            }`}
          >
            <option value="">
              Select payment method
            </option>

            {PAYMENT_METHODS.map(
              (paymentMethod) => (
                <option
                  key={
                    paymentMethod
                  }
                  value={
                    paymentMethod
                  }
                >
                  {paymentMethod}
                </option>
              )
            )}
          </select>

          {errors.method && (
            <p className="mt-1.5 text-sm text-red-600">
              {errors.method}
            </p>
          )}
        </div>

        <div className="mt-5">
          <label
            htmlFor="paymentReference"
            className="mb-2 block text-sm font-bold text-slate-800"
          >
            Payment reference
          </label>

          <input
            id="paymentReference"
            type="text"
            value={reference}
            onChange={(event) =>
              onReferenceChange(
                event.target.value
              )
            }
            maxLength={150}
            placeholder="Bank or transaction reference"
            aria-invalid={
              Boolean(
                errors.reference
              )
            }
            className={`w-full rounded-xl border px-4 py-3.5 outline-none transition focus:ring-4 ${
              errors.reference
                ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-100"
                : "border-slate-300 focus:border-emerald-600 focus:ring-emerald-100"
            }`}
          />

          {errors.reference && (
            <p className="mt-1.5 text-sm text-red-600">
              {
                errors.reference
              }
            </p>
          )}
        </div>

        <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-emerald-400"
          >
            {submitting && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}

            {submitting
              ? "Submitting..."
              : "Submit for review"}
          </button>
        </div>
      </form>
    </div>
  );
}

function PhotoModal({
  photo,
  projectName,
  onClose,
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Project photograph"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photograph"
        className="absolute inset-0"
      />

      <button
        type="button"
        onClick={onClose}
        aria-label="Close photograph"
        className="absolute right-5 top-5 z-20 rounded-full bg-white/10 px-4 py-2 font-bold text-white backdrop-blur hover:bg-white/20"
      >
        ✕
      </button>

      <img
        src={photo}
        alt={`${projectName || "Project"} enlarged site photograph`}
        className="relative z-10 max-h-[90vh] max-w-full rounded-2xl object-contain shadow-2xl"
      />
    </div>
  );
}

function ProjectDetailsSkeleton() {
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="h-20 border-b border-slate-200 bg-white" />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="h-72 animate-pulse rounded-3xl bg-slate-300" />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[1, 2, 3, 4, 5].map(
            (item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-2xl bg-white"
              />
            )
          )}
        </div>

        <div className="grid gap-6 xl:grid-cols-[1.7fr_1fr]">
          <div className="h-96 animate-pulse rounded-3xl bg-white" />

          <div className="h-80 animate-pulse rounded-3xl bg-white" />
        </div>
      </main>
    </div>
  );
}

function ProjectError({
  error,
  onRetry,
  onReturn,
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <section className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-2xl font-black text-red-700">
          !
        </span>

        <h1 className="mt-5 text-2xl font-black text-slate-950">
          Project could not be loaded
        </h1>

        <p className="mt-2 leading-6 text-slate-600">
          {error}
        </p>

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={onReturn}
            className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700 hover:bg-slate-100"
          >
            Return to dashboard
          </button>

          <button
            type="button"
            onClick={onRetry}
            className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white hover:bg-blue-700"
          >
            Try again
          </button>
        </div>
      </section>
    </main>
  );
}