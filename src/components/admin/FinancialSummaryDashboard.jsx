import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  adminFetch,
} from "../../utils/adminApi";

const API_URL =
  "http://localhost:5000/api/projects";

const initialSummary = {
  totalProjects: 0,
  completedProjects: 0,
  totalProjectValue: 0,
  totalExpenses: 0,
  totalClientPayments: 0,
  projectBalance: 0,
  totalCommission: 0,
  commissionReceived: 0,
  outstandingCommission: 0,
  commissionCollectionRate: 0,
  pendingPaymentRequests: 0,
  pendingCommissionProjects: 0,
  partiallyPaidCommissionProjects: 0,
  paidCommissionProjects: 0,
  averageProgress: 0,
};

const formatMoney = (value) =>
  Number(value || 0).toLocaleString(
    "en-GB",
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }
  );

const formatNumber = (value) =>
  Number(value || 0).toLocaleString(
    "en-GB"
  );

export default function FinancialSummaryDashboard({
  refreshKey,
}) {
  const [
    summary,
    setSummary,
  ] = useState(initialSummary);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState("");

  const loadFinancialSummary =
    useCallback(async () => {
      setLoading(true);
      setError("");

      try {
        const response =
          await adminFetch(
            `${API_URL}/financial/summary`
          );

        setSummary({
          ...initialSummary,
          ...response,
        });
      } catch (requestError) {
        console.error(
          "Financial summary error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to load financial summary"
        );
      } finally {
        setLoading(false);
      }
    }, []);

  useEffect(() => {
    loadFinancialSummary();
  }, [
    loadFinancialSummary,
    refreshKey,
  ]);

  const collectionRate =
    Math.min(
      100,
      Math.max(
        0,
        Number(
          summary.commissionCollectionRate ||
            0
        )
      )
    );

  const cards = [
    {
      title: "Total Projects",
      value: formatNumber(
        summary.totalProjects
      ),
      detail:
        `${formatNumber(
          summary.completedProjects
        )} completed`,
      colour:
        "border-blue-200 bg-blue-50 text-blue-800",
    },
    {
      title: "Total Project Value",
      value:
        `₵${formatMoney(
          summary.totalProjectValue
        )}`,
      detail:
        "Combined project budgets",
      colour:
        "border-indigo-200 bg-indigo-50 text-indigo-800",
    },
    {
      title: "Client Payments",
      value:
        `₵${formatMoney(
          summary.totalClientPayments
        )}`,
      detail:
        `Balance: ₵${formatMoney(
          summary.projectBalance
        )}`,
      colour:
        "border-emerald-200 bg-emerald-50 text-emerald-800",
    },
    {
      title: "Project Expenses",
      value:
        `₵${formatMoney(
          summary.totalExpenses
        )}`,
      detail:
        "Recorded project expenses",
      colour:
        "border-orange-200 bg-orange-50 text-orange-800",
    },
    {
      title: "Total Commission",
      value:
        `₵${formatMoney(
          summary.totalCommission
        )}`,
      detail:
        "Total management commission",
      colour:
        "border-purple-200 bg-purple-50 text-purple-800",
    },
    {
      title: "Commission Received",
      value:
        `₵${formatMoney(
          summary.commissionReceived
        )}`,
      detail:
        `${collectionRate.toFixed(
          1
        )}% collected`,
      colour:
        "border-green-200 bg-green-50 text-green-800",
    },
    {
      title: "Outstanding Commission",
      value:
        `₵${formatMoney(
          summary.outstandingCommission
        )}`,
      detail:
        `${formatNumber(
          summary.pendingCommissionProjects
        )} pending projects`,
      colour:
        "border-yellow-200 bg-yellow-50 text-yellow-800",
    },
    {
      title: "Payment Requests",
      value: formatNumber(
        summary.pendingPaymentRequests
      ),
      detail:
        "Awaiting Admin review",
      colour:
        "border-red-200 bg-red-50 text-red-800",
    },
  ];

  if (loading) {
    return (
      <div className="mb-8 rounded-xl bg-white p-6 shadow">
        <p className="text-gray-500">
          Loading financial summary...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mb-8 rounded-xl border border-red-200 bg-red-50 p-6">
        <h2 className="text-xl font-bold text-red-700">
          Financial summary unavailable
        </h2>

        <p className="mt-2 text-red-600">
          {error}
        </p>

        <button
          type="button"
          onClick={
            loadFinancialSummary
          }
          className="mt-4 rounded bg-red-600 px-4 py-2 text-white hover:bg-red-700"
        >
          Try Again
        </button>
      </div>
    );
  }

  return (
    <section className="mb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            Financial Summary
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Portfolio-wide project,
            payment and commission totals
          </p>
        </div>

        <button
          type="button"
          onClick={
            loadFinancialSummary
          }
          className="rounded bg-slate-700 px-4 py-2 text-white hover:bg-slate-800"
        >
          Refresh Summary
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.title}
            className={`rounded-xl border p-5 shadow-sm ${card.colour}`}
          >
            <p className="text-sm font-semibold">
              {card.title}
            </p>

            <p className="mt-2 text-2xl font-bold">
              {card.value}
            </p>

            <p className="mt-2 text-xs opacity-80">
              {card.detail}
            </p>
          </article>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl bg-white p-6 shadow">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-900">
              Commission Collection
            </h3>

            <span className="font-semibold text-green-700">
              {collectionRate.toFixed(
                1
              )}%
            </span>
          </div>

          <div className="mt-4 h-4 overflow-hidden rounded-full bg-gray-200">
            <div
              className="h-full rounded-full bg-green-600 transition-all"
              style={{
                width:
                  `${collectionRate}%`,
              }}
            />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-gray-500">
                Received
              </p>

              <p className="font-semibold">
                ₵
                {formatMoney(
                  summary.commissionReceived
                )}
              </p>
            </div>

            <div>
              <p className="text-gray-500">
                Outstanding
              </p>

              <p className="font-semibold">
                ₵
                {formatMoney(
                  summary.outstandingCommission
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-white p-6 shadow">
          <h3 className="font-bold text-gray-900">
            Commission Projects
          </h3>

          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-lg bg-yellow-50 p-3">
              <p className="text-2xl font-bold text-yellow-700">
                {formatNumber(
                  summary.pendingCommissionProjects
                )}
              </p>

              <p className="text-xs text-yellow-700">
                Pending
              </p>
            </div>

            <div className="rounded-lg bg-blue-50 p-3">
              <p className="text-2xl font-bold text-blue-700">
                {formatNumber(
                  summary.partiallyPaidCommissionProjects
                )}
              </p>

              <p className="text-xs text-blue-700">
                Partially Paid
              </p>
            </div>

            <div className="rounded-lg bg-green-50 p-3">
              <p className="text-2xl font-bold text-green-700">
                {formatNumber(
                  summary.paidCommissionProjects
                )}
              </p>

              <p className="text-xs text-green-700">
                Paid
              </p>
            </div>
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Average project progress:{" "}
            <strong>
              {Number(
                summary.averageProgress ||
                  0
              ).toFixed(1)}
              %
            </strong>
          </p>
        </div>
      </div>
    </section>
  );
}