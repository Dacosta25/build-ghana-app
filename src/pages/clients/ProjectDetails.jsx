import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/$/, "");
const SERVER_URL = API_URL.replace(/\/api\/?$/, "");

const PAYMENT_METHODS = ["Bank Transfer", "Mobile Money Transfer", "Card Payment", "Other"];

const PROJECT_FUNDING_DETAILS = {
  bank: {
    bankName: import.meta.env.VITE_PAYMENT_BANK_NAME || "Ghana Commercial Bank (GCB)",
    accountName: import.meta.env.VITE_PAYMENT_BANK_ACCOUNT_NAME || "Dacosta Aboagye Mensah",
    accountNumber: import.meta.env.VITE_PAYMENT_BANK_ACCOUNT_NUMBER || "602590000546",
    branch: import.meta.env.VITE_PAYMENT_BANK_BRANCH || "Kumasi, Asafo",
    swiftCode: import.meta.env.VITE_PAYMENT_BANK_SWIFT || "Not configured",
  },
  mobileMoney: {
    provider: import.meta.env.VITE_PAYMENT_MOMO_PROVIDER || "MTN Mobile Money",
    accountName: import.meta.env.VITE_PAYMENT_MOMO_ACCOUNT_NAME || "Dacosta Aboagye Mensah",
    number: import.meta.env.VITE_PAYMENT_MOMO_NUMBER || "+233535694131",
  },
};

const clampProgress = (value) => Math.min(Math.max(Number(value) || 0, 0), 100);
const formatCurrency = (value) => new Intl.NumberFormat("en-GH", {
  style: "currency", currency: "GHS", minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(Number(value) || 0);
const formatDate = (value, includeTime = false) => {
  if (!value) return "Not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not available";
  return new Intl.DateTimeFormat("en-GB", includeTime
    ? { dateStyle: "medium", timeStyle: "short" }
    : { dateStyle: "medium" }).format(date);
};
const getImageUrl = (photo) => {
  if (!photo) return "";
  if (photo.startsWith("http://") || photo.startsWith("https://")) return photo;
  return `${SERVER_URL}${photo.startsWith("/") ? photo : `/${photo}`}`;
};
const normaliseProject = (data) => data?.project && typeof data.project === "object" ? data.project : data;
const getStatusStyles = (status) => {
  const value = String(status || "Not Started").toLowerCase();
  if (value.includes("complete") || value === "approved" || value === "paid") return { badge: "border-emerald-200 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" };
  if (value.includes("progress") || value.includes("active")) return { badge: "border-blue-200 bg-blue-50 text-blue-700", dot: "bg-blue-500" };
  if (value.includes("pending") || value.includes("hold")) return { badge: "border-amber-200 bg-amber-50 text-amber-700", dot: "bg-amber-500" };
  if (value.includes("reject") || value.includes("cancel")) return { badge: "border-red-200 bg-red-50 text-red-700", dot: "bg-red-500" };
  return { badge: "border-slate-200 bg-slate-50 text-slate-700", dot: "bg-slate-400" };
};

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedPhoto, setSelectedPhoto] = useState("");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentErrors, setPaymentErrors] = useState({});
  const [paymentMessage, setPaymentMessage] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [copiedFundingField, setCopiedFundingField] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const fetchProject = async () => {
      if (!id) { setError("No project ID was provided."); setLoading(false); return; }
      try {
        setLoading(true); setError("");
        const token = localStorage.getItem("token");
        if (!token) { navigate("/login", { replace: true }); return; }
        const response = await fetch(`${API_URL}/projects/client/project/${id}`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          if (response.status === 401 || response.status === 403) {
            clearClientSession(); navigate("/login", { replace: true }); return;
          }
          throw new Error(data.message || "Unable to load the project.");
        }
        setProject(normaliseProject(data));
      } catch (requestError) {
        if (requestError.name !== "AbortError") {
          console.error("Project fetch error:", requestError);
          setProject(null); setError(requestError.message || "Unable to load the project.");
        }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    };
    void fetchProject();
    return () => controller.abort();
  }, [id, navigate, refreshKey]);

  const financialSummary = useMemo(() => {
    const expenses = Array.isArray(project?.expenses) ? project.expenses : [];
    const payments = Array.isArray(project?.payments) ? project.payments : [];
    const totalExpenses = expenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const totalPayments = payments.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const budget = Number(project?.budget) || 0;
    return { expenses, payments, totalExpenses, totalPayments, budget,
      remainingBudget: Math.max(budget - totalExpenses, 0),
      fundingBalance: totalPayments - totalExpenses };
  }, [project]);

  const copyFundingDetail = async (fieldName, value) => {
    try {
      const cleanValue = String(value || "").trim();
      if (!cleanValue) return;
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(cleanValue);
      else {
        const element = document.createElement("textarea");
        element.value = cleanValue; element.style.position = "fixed"; element.style.opacity = "0";
        document.body.appendChild(element); element.focus(); element.select(); document.execCommand("copy"); element.remove();
      }
      setCopiedFundingField(fieldName);
      window.setTimeout(() => setCopiedFundingField(""), 2000);
    } catch (copyError) { console.error("Copy funding detail error:", copyError); }
  };

  const validatePayment = () => {
    const errors = {};
    const numericAmount = Number(paymentAmount);
    const cleanReference = paymentReference.trim();
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) errors.amount = "Enter a valid payment amount greater than zero.";
    else if (numericAmount > 100000000) errors.amount = "The payment amount is too large.";
    if (!PAYMENT_METHODS.includes(paymentMethod)) errors.method = "Select the payment method used.";
    if (!cleanReference) errors.reference = "Payment reference is required.";
    else if (cleanReference.length > 150) errors.reference = "Payment reference cannot exceed 150 characters.";
    return { errors, numericAmount, cleanReference };
  };

  const resetPaymentForm = () => { setPaymentAmount(""); setPaymentMethod(""); setPaymentReference(""); setPaymentErrors({}); };
  const closePaymentModal = () => { if (!submittingPayment) { setShowPaymentModal(false); resetPaymentForm(); } };
  const submitPaymentRequest = async (event) => {
    event.preventDefault();
    if (submittingPayment || !project?._id) return;
    const { errors, numericAmount, cleanReference } = validatePayment();
    if (Object.keys(errors).length) { setPaymentErrors(errors); return; }
    try {
      setSubmittingPayment(true); setPaymentErrors({}); setPaymentMessage("");
      const token = localStorage.getItem("token");
      if (!token) { clearClientSession(); navigate("/login", { replace: true }); return; }
      const response = await fetch(`${API_URL}/projects/${project._id}/request-payment`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ amount: numericAmount, method: paymentMethod, reference: cleanReference }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) { clearClientSession(); navigate("/login", { replace: true }); return; }
        throw new Error(data.message || "Unable to submit the payment request.");
      }
      setProject(normaliseProject(data)); setShowPaymentModal(false); resetPaymentForm();
      setPaymentMessage("Payment information was submitted successfully and is awaiting review.");
    } catch (requestError) {
      console.error("Submit payment request error:", requestError);
      setPaymentErrors({ form: requestError.message || "Unable to submit the payment request." });
    } finally { setSubmittingPayment(false); }
  };

  if (loading) return <ProjectDetailsSkeleton />;
  if (error || !project) return <ProjectError error={error || "The project could not be found."} onRetry={() => setRefreshKey((n) => n + 1)} onReturn={() => navigate("/client")} />;

  const progress = clampProgress(project.progress);
  const status = project.projectStatus || "Not Started";
  const statusStyles = getStatusStyles(status);
  const assignedWorkers = Array.isArray(project.assignedWorkers) ? project.assignedWorkers : [];
  const projectPhotos = Array.isArray(project.projectPhotos) ? project.projectPhotos : [];
  const updates = Array.isArray(project.updates) ? project.updates : [];
  const paymentRequests = Array.isArray(project.paymentRequests) ? project.paymentRequests : [];
  const notifications = Array.isArray(project.notifications) ? project.notifications : [];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/client" className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-xl font-bold" aria-label="Return to client dashboard">←</Link>
            <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600">Project details</p><h1 className="truncate text-lg font-black sm:text-xl">{project.projectName || "Construction Project"}</h1></div>
          </div>
          <button type="button" onClick={() => setRefreshKey((n) => n + 1)} className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold">Refresh</button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {paymentMessage && <div role="status" className="mb-6 flex justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-700"><div><p className="font-bold">Payment submitted</p><p className="mt-1 text-sm">{paymentMessage}</p></div><button type="button" onClick={() => setPaymentMessage("")}>✕</button></div>}

        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 px-6 py-8 text-white shadow-xl sm:px-8">
          <div className="relative z-10 grid gap-8 xl:grid-cols-[1fr_auto] xl:items-end">
            <div><span className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${statusStyles.badge}`}><span className={`h-2 w-2 rounded-full ${statusStyles.dot}`} />{status}</span><h2 className="mt-5 text-3xl font-black sm:text-4xl">{project.projectName}</h2><p className="mt-3 text-slate-300">{project.projectLocation || "Location not specified"}</p><div className="mt-6 flex flex-wrap gap-3"><InfoPill label="Project type" value={project.projectType || "Not specified"} /><InfoPill label="Assigned workers" value={assignedWorkers.length} /><InfoPill label="Site photographs" value={projectPhotos.length} /></div></div>
            <div className="min-w-64 rounded-2xl border border-white/10 bg-white/10 p-5"><p className="text-sm text-slate-300">Project progress</p><p className="mt-1 text-4xl font-black">{progress}%</p><div className="mt-4 h-3 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" style={{ width: `${progress}%` }} /></div></div>
          </div>
        </section>

        <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard label="Progress" value={`${progress}%`} icon="◉" colour="blue" />
          <SummaryCard label="Workers" value={assignedWorkers.length} icon="♟" colour="purple" />
          <SummaryCard label="Photos" value={projectPhotos.length} icon="▧" colour="amber" />
          <SummaryCard label="Expenses" value={formatCurrency(financialSummary.totalExpenses)} icon="↗" colour="red" compact />
          <SummaryCard label="Total paid" value={formatCurrency(financialSummary.totalPayments)} icon="✓" colour="green" compact />
        </section>

        <div className="mt-8 grid gap-6 xl:grid-cols-[1.7fr_1fr]">
          <div className="space-y-6">
            <Panel title="Project overview" description="Core information and current project position."><div className="grid gap-4 sm:grid-cols-2"><DetailItem label="Status" value={status} /><DetailItem label="Project type" value={project.projectType || "Not specified"} /><DetailItem label="Location" value={project.projectLocation || "Not specified"} /><DetailItem label="Project budget" value={formatCurrency(financialSummary.budget)} /><DetailItem label="Expenses recorded" value={formatCurrency(financialSummary.totalExpenses)} /><DetailItem label="Remaining budget" value={formatCurrency(financialSummary.remainingBudget)} /></div><div className="mt-5 rounded-2xl bg-slate-50 p-4"><p className="text-xs font-bold uppercase text-slate-500">Project notes</p><p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{project.notes || "No project notes have been added yet."}</p></div></Panel>
            <Panel title="Project photographs" description="Site images and visual construction updates." count={projectPhotos.length}>{projectPhotos.length ? <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{projectPhotos.map((photo, index) => <button key={`${photo}-${index}`} type="button" onClick={() => setSelectedPhoto(getImageUrl(photo))} className="overflow-hidden rounded-2xl"><img src={getImageUrl(photo)} alt={`${project.projectName} site update ${index + 1}`} className="h-40 w-full object-cover sm:h-52" /></button>)}</div> : <EmptyState icon="▧" title="No photographs yet" description="Site photographs will appear here after upload." />}</Panel>
            <Panel title="Project timeline" description="Recorded milestones and progress updates." count={updates.length}>{updates.length ? <div className="space-y-3">{updates.map((update, index) => <div key={update._id || index} className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><div className="flex justify-between"><h3 className="font-black">{update.title || "Project update"}</h3><time className="text-xs text-slate-500">{formatDate(update.date)}</time></div><p className="mt-2 text-sm text-slate-600">{update.description}</p></div>)}</div> : <EmptyState icon="◉" title="No timeline updates yet" description="Project updates will appear here." />}</Panel>
            <Panel title="Assigned workers" description="Construction professionals assigned to this project." count={assignedWorkers.length}>{assignedWorkers.length ? <div className="grid gap-3 sm:grid-cols-2">{assignedWorkers.map((worker, index) => <div key={worker._id || index} className="flex items-center gap-4 rounded-2xl border p-4"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 font-black text-emerald-700">{String(worker.fullName || "W").charAt(0)}</span><div><p className="font-black">{worker.fullName || "Assigned worker"}</p><p className="text-sm text-slate-500">{worker.profession || "Construction professional"}</p></div></div>)}</div> : <EmptyState icon="♟" title="No workers assigned" description="Assigned workers will appear here." />}</Panel>
            <Panel title="Project expenses" description="Recorded project expenditure." count={financialSummary.expenses.length}>{financialSummary.expenses.length ? <><div className="space-y-3">{financialSummary.expenses.map((expense, index) => <div key={expense._id || index} className="flex justify-between rounded-xl border p-4"><div><p className="font-bold">{expense.description || "Project expense"}</p><p className="text-xs text-slate-500">{formatDate(expense.date || expense.createdAt)}</p></div><p className="font-black">{formatCurrency(expense.amount)}</p></div>)}</div><div className="mt-4 flex justify-between rounded-2xl bg-slate-950 p-4 text-white"><span>Total expenses</span><strong>{formatCurrency(financialSummary.totalExpenses)}</strong></div></> : <EmptyState icon="↗" title="No expenses recorded" description="Approved expenses will appear here." />}</Panel>
            <Panel title="Project payments" description="Payments recorded against this project." count={financialSummary.payments.length}>{financialSummary.payments.length ? <><div className="space-y-3">{financialSummary.payments.map((payment, index) => <div key={payment._id || index} className="flex justify-between rounded-2xl border p-4"><div><p className="font-black">{payment.method || "Payment"}</p><p className="text-sm text-slate-500">{payment.reference || "No reference"}</p></div><p className="font-black text-emerald-700">{formatCurrency(payment.amount)}</p></div>)}</div><div className="mt-4 flex justify-between rounded-2xl bg-emerald-600 p-4 text-white"><span>Total paid</span><strong>{formatCurrency(financialSummary.totalPayments)}</strong></div></> : <EmptyState icon="✓" title="No payments recorded" description="Confirmed payments will appear here." />}</Panel>
          </div>

          <aside className="space-y-6">
            <Panel title="Financial summary" description="A quick view of project funding."><div className="space-y-3"><FinancialRow label="Project budget" value={formatCurrency(financialSummary.budget)} /><FinancialRow label="Total paid" value={formatCurrency(financialSummary.totalPayments)} valueClass="text-emerald-700" /><FinancialRow label="Total expenses" value={formatCurrency(financialSummary.totalExpenses)} valueClass="text-red-700" /><FinancialRow label="Remaining budget" value={formatCurrency(financialSummary.remainingBudget)} valueClass="text-blue-700" /><FinancialRow label="Funding balance" value={formatCurrency(financialSummary.fundingBalance)} valueClass={financialSummary.fundingBalance < 0 ? "text-red-700" : "text-emerald-700"} /></div></Panel>

            <Panel title="Project funding" description="Use bank transfer or Mobile Money to fund this project.">
              <div className="space-y-5">
                <FundingMethodCard icon="🏦" title="Bank transfer" description="Transfer project funds to the official bank account.">
                  <FundingDetailRow label="Bank" value={PROJECT_FUNDING_DETAILS.bank.bankName} copied={copiedFundingField === "bankName"} onCopy={() => copyFundingDetail("bankName", PROJECT_FUNDING_DETAILS.bank.bankName)} />
                  <FundingDetailRow label="Account name" value={PROJECT_FUNDING_DETAILS.bank.accountName} copied={copiedFundingField === "bankAccountName"} onCopy={() => copyFundingDetail("bankAccountName", PROJECT_FUNDING_DETAILS.bank.accountName)} />
                  <FundingDetailRow label="Account number" value={PROJECT_FUNDING_DETAILS.bank.accountNumber} copied={copiedFundingField === "bankAccountNumber"} onCopy={() => copyFundingDetail("bankAccountNumber", PROJECT_FUNDING_DETAILS.bank.accountNumber)} />
                  <FundingDetailRow label="Branch" value={PROJECT_FUNDING_DETAILS.bank.branch} copied={copiedFundingField === "bankBranch"} onCopy={() => copyFundingDetail("bankBranch", PROJECT_FUNDING_DETAILS.bank.branch)} />
                  <FundingDetailRow label="SWIFT code" value={PROJECT_FUNDING_DETAILS.bank.swiftCode} copied={copiedFundingField === "swiftCode"} onCopy={() => copyFundingDetail("swiftCode", PROJECT_FUNDING_DETAILS.bank.swiftCode)} />
                </FundingMethodCard>
                <FundingMethodCard icon="📱" title="Mobile Money transfer" description="Send project funds through the official Mobile Money account.">
                  <FundingDetailRow label="Provider" value={PROJECT_FUNDING_DETAILS.mobileMoney.provider} copied={copiedFundingField === "momoProvider"} onCopy={() => copyFundingDetail("momoProvider", PROJECT_FUNDING_DETAILS.mobileMoney.provider)} />
                  <FundingDetailRow label="Account name" value={PROJECT_FUNDING_DETAILS.mobileMoney.accountName} copied={copiedFundingField === "momoAccountName"} onCopy={() => copyFundingDetail("momoAccountName", PROJECT_FUNDING_DETAILS.mobileMoney.accountName)} />
                  <FundingDetailRow label="Mobile Money number" value={PROJECT_FUNDING_DETAILS.mobileMoney.number} copied={copiedFundingField === "momoNumber"} onCopy={() => copyFundingDetail("momoNumber", PROJECT_FUNDING_DETAILS.mobileMoney.number)} />
                </FundingMethodCard>
              </div>
              <div className="mt-5 rounded-2xl border border-blue-200 bg-blue-50 p-4"><p className="text-sm font-bold text-blue-900">Payment reference</p><p className="mt-1 text-sm text-blue-800">Use <strong>{project.projectName}</strong> as the transfer reference.</p></div>
              <button type="button" onClick={() => { setPaymentErrors({}); setPaymentMethod(""); setShowPaymentModal(true); }} className="mt-5 w-full rounded-xl bg-emerald-600 px-4 py-3 font-bold text-white">Submit payment details</button>
            </Panel>

            <Panel title="Payment submissions" description="Payment information waiting for review." count={paymentRequests.length}>{paymentRequests.length ? <div className="space-y-3">{paymentRequests.map((request, index) => <PaymentRequestCard key={request._id || index} request={request} />)}</div> : <EmptyState icon="GH₵" title="No submissions yet" description="Submitted payment information will appear here." compact />}</Panel>
            <Panel title="Recent activity" description="Latest project notifications." count={notifications.length}>{notifications.length ? <div className="space-y-4">{[...notifications].reverse().slice(0, 8).map((notification, index) => <div key={notification._id || index} className="flex gap-3"><span className="mt-1 h-2.5 w-2.5 rounded-full bg-blue-500" /><div><p className="text-sm text-slate-700">{notification.message}</p><p className="text-xs text-slate-400">{formatDate(notification.date || notification.createdAt, true)}</p></div></div>)}</div> : <EmptyState icon="GH₵" title="No recent activity" description="New project activity will appear here." compact />}</Panel>
          </aside>
        </div>
      </main>

      {showPaymentModal && <PaymentModal amount={paymentAmount} method={paymentMethod} reference={paymentReference} errors={paymentErrors} submitting={submittingPayment} onAmountChange={(value) => { setPaymentAmount(value); clearPaymentError("amount", setPaymentErrors); }} onMethodChange={(value) => { setPaymentMethod(value); clearPaymentError("method", setPaymentErrors); }} onReferenceChange={(value) => { setPaymentReference(value); clearPaymentError("reference", setPaymentErrors); }} onClose={closePaymentModal} onSubmit={submitPaymentRequest} />}
      {selectedPhoto && <PhotoModal photo={selectedPhoto} projectName={project.projectName} onClose={() => setSelectedPhoto("")} />}
    </div>
  );
}

function clearClientSession() { localStorage.removeItem("token"); localStorage.removeItem("clientId"); localStorage.removeItem("client"); }
function clearPaymentError(fieldName, setter) { setter((current) => { const updated = { ...current }; delete updated[fieldName]; delete updated.form; return updated; }); }
function InfoPill({ label, value }) { return <div className="rounded-xl border border-white/10 bg-white/10 px-4 py-3"><p className="text-xs text-slate-300">{label}</p><p className="mt-1 font-bold text-white">{value}</p></div>; }
function SummaryCard({ label, value, icon, colour, compact = false }) { const styles = { blue: "bg-blue-50 text-blue-700", purple: "bg-purple-50 text-purple-700", amber: "bg-amber-50 text-amber-700", red: "bg-red-50 text-red-700", green: "bg-emerald-50 text-emerald-700" }; return <article className="rounded-2xl border bg-white p-5 shadow-sm"><div className="flex justify-between"><div><p className="text-sm text-slate-500">{label}</p><p className={`mt-2 font-black ${compact ? "text-lg" : "text-3xl"}`}>{value}</p></div><span className={`flex h-11 w-11 items-center justify-center rounded-xl ${styles[colour]}`}>{icon}</span></div></article>; }
function Panel({ title, description, count, children }) { return <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="mb-5 flex justify-between"><div><h2 className="text-xl font-black">{title}</h2>{description && <p className="mt-1 text-sm text-slate-500">{description}</p>}</div>{Number.isFinite(count) && <span className="flex h-8 min-w-8 items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-black">{count}</span>}</div>{children}</section>; }
function DetailItem({ label, value }) { return <div className="rounded-2xl border bg-white p-4"><p className="text-xs font-bold uppercase text-slate-500">{label}</p><p className="mt-2 font-bold">{value}</p></div>; }
function FinancialRow({ label, value, valueClass = "text-slate-950" }) { return <div className="flex justify-between rounded-xl bg-slate-50 px-4 py-3"><span className="text-sm text-slate-600">{label}</span><span className={`font-black ${valueClass}`}>{value}</span></div>; }
function FundingMethodCard({ icon, title, description, children }) { return <section className="rounded-2xl border bg-slate-50 p-4"><div className="flex gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-xl shadow-sm">{icon}</span><div><h3 className="font-black">{title}</h3><p className="mt-1 text-sm text-slate-500">{description}</p></div></div><div className="mt-4 space-y-3">{children}</div></section>; }
function FundingDetailRow({ label, value, copied, onCopy }) { return <div className="flex items-center justify-between gap-3 rounded-xl border bg-white px-4 py-3"><div className="min-w-0"><p className="text-xs font-bold uppercase text-slate-500">{label}</p><p className="mt-1 break-all font-black">{value}</p></div><button type="button" onClick={onCopy} className="shrink-0 rounded-lg border px-3 py-2 text-xs font-bold">{copied ? "Copied" : "Copy"}</button></div>; }
function PaymentRequestCard({ request }) { const status = request.status || "Pending"; const styles = getStatusStyles(status); return <article className="rounded-2xl border p-4"><div className="flex justify-between"><div><p className="font-black">{formatCurrency(request.amount)}</p><p className="text-sm text-slate-500">{request.method}</p></div><span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${styles.badge}`}>{status}</span></div><p className="mt-3 break-all text-sm font-bold">{request.reference || "Not provided"}</p>{status === "Rejected" && request.rejectionReason && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{request.rejectionReason}</p>}</article>; }
function EmptyState({ icon, title, description, compact = false }) { return <div className={`rounded-2xl border border-dashed bg-slate-50 text-center ${compact ? "px-4 py-7" : "px-6 py-10"}`}><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-xl shadow-sm">{icon}</span><h3 className="mt-4 font-black">{title}</h3><p className="mt-1 text-sm text-slate-500">{description}</p></div>; }

function PaymentModal({ amount, method, reference, errors, submitting, onAmountChange, onMethodChange, onReferenceChange, onClose, onSubmit }) {
  return <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"><button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0" /><form onSubmit={onSubmit} className="relative z-10 w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl"><h2 className="text-2xl font-black">Submit payment details</h2>{errors.form && <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">{errors.form}</div>}<label className="mt-6 block text-sm font-bold">Amount paid<input type="number" min="0.01" step="0.01" value={amount} onChange={(e) => onAmountChange(e.target.value)} className="mt-2 w-full rounded-xl border p-3" /></label>{errors.amount && <p className="text-sm text-red-600">{errors.amount}</p>}<label className="mt-5 block text-sm font-bold">Payment method<select value={method} onChange={(e) => onMethodChange(e.target.value)} className="mt-2 w-full rounded-xl border p-3"><option value="">Select payment method</option>{PAYMENT_METHODS.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>{errors.method && <p className="text-sm text-red-600">{errors.method}</p>}<label className="mt-5 block text-sm font-bold">Payment reference<input type="text" maxLength={150} value={reference} onChange={(e) => onReferenceChange(e.target.value)} className="mt-2 w-full rounded-xl border p-3" /></label>{errors.reference && <p className="text-sm text-red-600">{errors.reference}</p>}<div className="mt-7 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={submitting} className="rounded-xl border px-5 py-3 font-bold">Cancel</button><button type="submit" disabled={submitting} className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white">{submitting ? "Submitting..." : "Submit for review"}</button></div></form></div>;
}
function PhotoModal({ photo, projectName, onClose }) { return <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"><button type="button" onClick={onClose} className="absolute inset-0" aria-label="Close" /><img src={photo} alt={`${projectName} enlarged site photograph`} className="relative z-10 max-h-[90vh] max-w-full rounded-2xl object-contain" /></div>; }
function ProjectDetailsSkeleton() { return <div className="min-h-screen bg-slate-100 p-8"><div className="mx-auto h-72 max-w-7xl animate-pulse rounded-3xl bg-slate-300" /></div>; }
function ProjectError({ error, onRetry, onReturn }) { return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4"><section className="w-full max-w-lg rounded-3xl border border-red-200 bg-white p-8 text-center shadow-xl"><h1 className="text-2xl font-black">Project could not be loaded</h1><p className="mt-2 text-slate-600">{error}</p><div className="mt-7 flex justify-center gap-3"><button type="button" onClick={onReturn} className="rounded-xl border px-5 py-3 font-bold">Return to dashboard</button><button type="button" onClick={onRetry} className="rounded-xl bg-blue-600 px-5 py-3 font-bold text-white">Try again</button></div></section></main>; }
