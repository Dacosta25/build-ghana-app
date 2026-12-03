import { useCallback, useEffect, useMemo, useState } from "react";

import { adminFetch } from "../../utils/adminApi";

const API_URL = "http://localhost:5000/api";

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value) => {
  if (!value) {
    return "Not recorded";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Invalid date";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const getStatusStyles = (status) => {
  if (status === "Paid") {
    return "border-green-200 bg-green-50 text-green-700";
  }

  if (status === "Partially Paid") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-slate-200 bg-slate-50 text-slate-700";
};

export default function CommissionPaymentHistory({
  refreshKey,
}) {
  const [historyData, setHistoryData] = useState({
    totalRecords: 0,
    totalAmountRecorded: 0,
    records: [],
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadCommissionHistory = useCallback(
    async ({ showFullLoader = false } = {}) => {
      try {
        if (showFullLoader) {
          setLoading(true);
        } else {
          setRefreshing(true);
        }

        setError("");

        const response = await adminFetch(
          `${API_URL}/projects/financial/commission-payments`
        );

        setHistoryData({
          totalRecords: Number(response?.totalRecords || 0),
          totalAmountRecorded: Number(
            response?.totalAmountRecorded || 0
          ),
          records: Array.isArray(response?.records)
            ? response.records
            : [],
        });
      } catch (requestError) {
        console.error(
          "Load commission payment history error:",
          requestError
        );

        setError(
          requestError.message ||
            "Unable to load commission payment history"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadCommissionHistory({
      showFullLoader: true,
    });
  }, [loadCommissionHistory, refreshKey]);

  const filteredRecords = useMemo(() => {
    const cleanSearchTerm = searchTerm
      .trim()
      .toLowerCase();

    return historyData.records.filter((record) => {
      const projectName =
        record.project?.projectName?.toLowerCase() || "";

      const clientName =
        record.client?.fullName?.toLowerCase() || "";

      const clientEmail =
        record.client?.email?.toLowerCase() || "";

      const reference =
        record.reference?.toLowerCase() || "";

      const method =
        record.method?.toLowerCase() || "";

      const administratorName =
        record.recordedBy?.fullName?.toLowerCase() || "";

      const matchesSearch =
        !cleanSearchTerm ||
        projectName.includes(cleanSearchTerm) ||
        clientName.includes(cleanSearchTerm) ||
        clientEmail.includes(cleanSearchTerm) ||
        reference.includes(cleanSearchTerm) ||
        method.includes(cleanSearchTerm) ||
        administratorName.includes(cleanSearchTerm);

      const matchesStatus =
        statusFilter === "All" ||
        record.paymentStatus === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [
    historyData.records,
    searchTerm,
    statusFilter,
  ]);

  const filteredAmount = useMemo(
    () =>
      filteredRecords.reduce(
        (total, record) =>
          total + Number(record.amount || 0),
        0
      ),
    [filteredRecords]
  );

  const clearFilters = () => {
    setSearchTerm("");
    setStatusFilter("All");
  };

  if (loading) {
    return (
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex min-h-48 items-center justify-center">
          <div className="text-center">
            <div className="mx-auto h-9 w-9 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600" />

            <p className="mt-4 font-semibold text-slate-800">
              Loading commission history
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Retrieving recorded commission payments.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h3 className="text-xl font-bold text-slate-900">
              Commission Payment History
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Complete records of commission payments
              received across all projects.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              loadCommissionHistory()
            }
            disabled={refreshing}
            className="w-fit rounded-lg bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {refreshing
              ? "Refreshing..."
              : "Refresh History"}
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <article className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <p className="text-sm font-semibold text-blue-700">
              Total payment records
            </p>

            <p className="mt-2 text-2xl font-bold text-blue-900">
              {historyData.totalRecords}
            </p>
          </article>

          <article className="rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="text-sm font-semibold text-green-700">
              Total commission recorded
            </p>

            <p className="mt-2 text-2xl font-bold text-green-900">
              {formatCurrency(
                historyData.totalAmountRecorded
              )}
            </p>
          </article>
        </div>
      </div>

      <div className="border-b border-slate-200 bg-slate-50 p-5 sm:p-6">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
          <div>
            <label
              htmlFor="commission-history-search"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Search history
            </label>

            <input
              id="commission-history-search"
              type="search"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
              placeholder="Project, client, reference or method"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label
              htmlFor="commission-status-filter"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Status
            </label>

            <select
              id="commission-status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="All">All statuses</option>
              <option value="Partially Paid">
                Partially Paid
              </option>
              <option value="Paid">Paid</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={clearFilters}
              className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 lg:w-auto"
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-slate-700">
            {filteredRecords.length}{" "}
            {filteredRecords.length === 1
              ? "record"
              : "records"}{" "}
            shown
          </span>

          <span className="text-slate-500">
            Filtered amount:{" "}
            <strong className="text-slate-800">
              {formatCurrency(filteredAmount)}
            </strong>
          </span>
        </div>
      </div>

      {error && (
        <div className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700 sm:m-6">
          <p className="font-bold">
            Commission history could not be loaded
          </p>

          <p className="mt-1 text-sm">{error}</p>

          <button
            type="button"
            onClick={() =>
              loadCommissionHistory({
                showFullLoader: true,
              })
            }
            className="mt-3 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
          >
            Try again
          </button>
        </div>
      )}

      {!error &&
        historyData.records.length === 0 && (
          <div className="p-8 text-center sm:p-12">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-xl">
              ₵
            </div>

            <h4 className="mt-4 font-bold text-slate-900">
              No commission payments recorded
            </h4>

            <p className="mt-1 text-sm text-slate-500">
              Commission payments will appear here after
              an administrator records them.
            </p>
          </div>
        )}

      {!error &&
        historyData.records.length > 0 &&
        filteredRecords.length === 0 && (
          <div className="p-8 text-center sm:p-12">
            <h4 className="font-bold text-slate-900">
              No matching records
            </h4>

            <p className="mt-1 text-sm text-slate-500">
              Change the search term or status filter.
            </p>

            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-900"
            >
              Clear filters
            </button>
          </div>
        )}

      {!error && filteredRecords.length > 0 && (
        <div className="overflow-x-auto">
          <table className="min-w-[1450px] w-full">
            <thead className="bg-slate-900 text-left text-xs uppercase tracking-wide text-slate-200">
              <tr>
                <th className="px-5 py-4 font-semibold">
                  Date
                </th>

                <th className="px-5 py-4 font-semibold">
                  Project
                </th>

                <th className="px-5 py-4 font-semibold">
                  Client
                </th>

                <th className="px-5 py-4 font-semibold">
                  Amount
                </th>

                <th className="px-5 py-4 font-semibold">
                  Method
                </th>

                <th className="px-5 py-4 font-semibold">
                  Reference
                </th>

                <th className="px-5 py-4 font-semibold">
                  Before payment
                </th>

                <th className="px-5 py-4 font-semibold">
                  After payment
                </th>

                <th className="px-5 py-4 font-semibold">
                  Recorded by
                </th>

                <th className="px-5 py-4 font-semibold">
                  Status
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {filteredRecords.map((record) => (
                <tr
                  key={record._id}
                  className="align-top transition hover:bg-slate-50"
                >
                  <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                    {formatDate(record.paidAt)}
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">
                      {record.project?.projectName ||
                        "Unnamed project"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {record.project?.projectLocation ||
                        "Location not provided"}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">
                      {record.client?.fullName ||
                        "Client unavailable"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {record.client?.email ||
                        "No email address"}
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 font-bold text-green-700">
                    {formatCurrency(record.amount)}
                  </td>

                  <td className="px-5 py-4 text-sm text-slate-700">
                    {record.method || "Not specified"}
                  </td>

                  <td className="px-5 py-4">
                    <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold text-slate-700">
                      {record.reference ||
                        "No reference"}
                    </span>

                    {record.notes && (
                      <p className="mt-2 max-w-xs text-xs text-slate-500">
                        {record.notes}
                      </p>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm">
                    <p className="text-slate-500">
                      Paid:{" "}
                      <strong className="text-slate-800">
                        {formatCurrency(
                          record.paidBeforePayment
                        )}
                      </strong>
                    </p>

                    <p className="mt-1 text-slate-500">
                      Outstanding:{" "}
                      <strong className="text-amber-700">
                        {formatCurrency(
                          record.outstandingBeforePayment
                        )}
                      </strong>
                    </p>
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm">
                    <p className="text-slate-500">
                      Paid:{" "}
                      <strong className="text-green-700">
                        {formatCurrency(
                          record.paidAfterPayment
                        )}
                      </strong>
                    </p>

                    <p className="mt-1 text-slate-500">
                      Outstanding:{" "}
                      <strong className="text-slate-800">
                        {formatCurrency(
                          record.outstandingAfterPayment
                        )}
                      </strong>
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">
                      {record.recordedBy?.fullName ||
                        "Administrator"}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      {record.recordedBy?.email ||
                        "Email unavailable"}
                    </p>
                  </td>

                  <td className="px-5 py-4">
                    <span
                      className={`inline-flex whitespace-nowrap rounded-full border px-3 py-1 text-xs font-bold ${getStatusStyles(
                        record.paymentStatus
                      )}`}
                    >
                      {record.paymentStatus ||
                        "Partially Paid"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}