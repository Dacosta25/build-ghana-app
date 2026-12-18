import { useEffect } from "react";

const clampProgress = (value) =>
  Math.min(Math.max(Number(value) || 0, 0), 100);

const formatDate = (value) => {
  if (!value) return "Not specified";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not specified";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
};

const formatCurrency = (value) => {
  if (value === null || value === undefined || value === "") {
    return "Not disclosed";
  }

  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
};

const firstValue = (...values) =>
  values.find(
    (value) =>
      value !== undefined &&
      value !== null &&
      String(value).trim() !== ""
  );

export default function WorkerAssignmentDetailsModal({
  project,
  responding,
  disabled,
  onClose,
  onRespond,
}) {
  useEffect(() => {
    if (!project) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !responding) onClose();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, project, responding]);

  if (!project) return null;

  const assignmentStatus = project.assignmentStatus || "Pending";
  const isPending = assignmentStatus === "Pending";
  const progress = clampProgress(project.progress);
  const description = firstValue(
    project.jobDescription,
    project.projectDescription,
    project.description,
    project.scopeOfWork,
    project.projectScope
  );
  const responsibilities = firstValue(
    project.workerResponsibilities,
    project.responsibilities,
    project.assignmentNotes,
    project.workerInstructions
  );
  const trade = firstValue(
    project.requiredProfession,
    project.requiredTrade,
    project.trade,
    project.projectType,
    project.propertyType
  );
  const supervisor = firstValue(
    project.supervisor?.fullName,
    project.projectManager?.fullName,
    project.siteManager?.fullName,
    project.supervisorName
  );
  const payment = firstValue(
    project.workerPayment,
    project.assignmentPayment,
    project.agreedRate,
    project.labourCost
  );
  const duration = firstValue(
    project.estimatedDuration,
    project.projectDuration,
    project.duration
  );
  const requirements = Array.isArray(project.requirements)
    ? project.requirements
    : Array.isArray(project.workerRequirements)
      ? project.workerRequirements
      : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="assignment-details-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !responding) onClose();
      }}
    >
      <section className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white/95 p-5 backdrop-blur sm:p-7">
          <div className="min-w-0">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-600">
              Assignment details
            </p>
            <h2
              id="assignment-details-title"
              className="mt-2 text-2xl font-black text-slate-950 sm:text-3xl"
            >
              {project.projectName || "Construction project"}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Review the project information before accepting or declining.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={responding}
            aria-label="Close assignment details"
            className="flex h-11 w-11 flex-none items-center justify-center rounded-full border border-slate-200 text-xl text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          >
            ×
          </button>
        </header>

        <div className="p-5 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="Location" value={project.projectLocation || "Not specified"} />
            <Detail label="Required trade" value={trade || "Not specified"} />
            <Detail label="Start date" value={formatDate(project.startDate)} />
            <Detail
              label="Expected completion"
              value={formatDate(project.expectedEndDate)}
            />
            <Detail label="Estimated duration" value={duration || "Not specified"} />
            <Detail label="Assignment payment" value={formatCurrency(payment)} />
            <Detail label="Site supervisor" value={supervisor || "Not assigned"} />
            <Detail label="Project status" value={project.projectStatus || "Not Started"} />
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  Current progress
                </p>
                <p className="mt-1 text-2xl font-black text-slate-950">{progress}%</p>
              </div>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700">
                {assignmentStatus}
              </span>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-blue-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <InformationSection title="Job description">
            <p className="whitespace-pre-line text-sm leading-7 text-slate-700">
              {description ||
                "A detailed job description has not yet been added. Contact GoBuild Ghana before responding if more information is required."}
            </p>
          </InformationSection>

          <InformationSection title="Worker responsibilities">
            <p className="whitespace-pre-line text-sm leading-7 text-slate-700">
              {responsibilities ||
                "Specific responsibilities have not yet been added to this assignment."}
            </p>
          </InformationSection>

          {requirements.length > 0 && (
            <InformationSection title="Requirements">
              <ul className="space-y-2">
                {requirements.map((requirement, index) => (
                  <li key={`${requirement}-${index}`} className="flex gap-3 text-sm text-slate-700">
                    <span className="mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-full bg-emerald-100 text-xs font-black text-emerald-700">
                      ✓
                    </span>
                    <span>{requirement}</span>
                  </li>
                ))}
              </ul>
            </InformationSection>
          )}

          {project.materialsProvided !== undefined && (
            <InformationSection title="Materials and tools">
              <p className="text-sm leading-7 text-slate-700">
                {project.materialsProvided
                  ? "Project materials are marked as provided. Confirm site-specific tools and collection arrangements with the supervisor."
                  : "Project materials are not marked as provided. Confirm material and tool responsibilities before accepting."}
              </p>
            </InformationSection>
          )}

          {isPending ? (
            <div className="mt-7 rounded-2xl border border-amber-200 bg-amber-50 p-5">
              <p className="font-black text-amber-950">Confirm only after reviewing the details</p>
              <p className="mt-1 text-sm leading-6 text-amber-800">
                Accepting confirms that the worker is available for the stated project dates and understands the available assignment information.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onRespond("Rejected")}
                  disabled={responding || disabled}
                  className="rounded-xl border border-red-200 bg-white px-5 py-3 font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                >
                  {responding ? "Updating..." : "Decline assignment"}
                </button>
                <button
                  type="button"
                  onClick={() => onRespond("Accepted")}
                  disabled={responding || disabled}
                  className="rounded-xl bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                >
                  {responding ? "Updating..." : "Accept assignment"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-7 rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm font-bold text-slate-700">
                Assignment response: {assignmentStatus}
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-2 break-words font-bold text-slate-900">{value}</p>
    </div>
  );
}

function InformationSection({ title, children }) {
  return (
    <section className="mt-6 rounded-2xl border border-slate-200 p-5 sm:p-6">
      <h3 className="text-lg font-black text-slate-950">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}
