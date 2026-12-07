import { useState } from "react";
import { adminFetch } from "../../utils/adminApi";

const API_URL =
  `${
    import.meta.env.VITE_API_URL ||
    "http://localhost:5000/api"
  }/projects`;

const initialProjectForm = {
  projectName: "",
  client: "",
  projectLocation: "",
  projectType: "",
  budget: "",
  commissionRate: "5",
  startDate: "",
  expectedEndDate: "",
  notes: "",
};

const money = (value) =>
  Number(value || 0).toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function Modal({ children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      {children}
    </div>
  );
}

function PaymentRequestSection({ title, items, empty, children }) {
  return (
    <div className="mt-8">
      <h2 className="mb-4 text-2xl font-bold">{title}</h2>
      {items.length ? (
        <div className="space-y-4">
          {items.map(({ project, request }) => (
            <div key={request._id} className="rounded-lg bg-white p-5 shadow">
              <div className="grid gap-3 md:grid-cols-2">
                <p><strong>Project:</strong> {project.projectName}</p>
                <p><strong>Client:</strong> {project.client?.fullName || "No client assigned"}</p>
                <p><strong>Amount:</strong> ₵{money(request.amount)}</p>
                <p><strong>Method:</strong> {request.method}</p>
                <p><strong>Reference:</strong> {request.reference}</p>
                <p><strong>Status:</strong> {request.status}</p>
              </div>
              {request.rejectionReason && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
                  <strong className="text-red-700">Rejection reason:</strong>{" "}
                  <span className="text-red-600">{request.rejectionReason}</span>
                </div>
              )}
              {children?.(project, request)}
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-lg bg-white p-6 text-gray-500 shadow">{empty}</div>
      )}
    </div>
  );
}

export default function ProjectManagement({ diaspora, workers, projects, setProjects }) {
  const [formData, setFormData] = useState(initialProjectForm);
  const [showModal, setShowModal] = useState(false);
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedWorkers, setSelectedWorkers] = useState([]);
  const [progressProject, setProgressProject] = useState(null);
  const [projectStatus, setProjectStatus] = useState("Planning");
  const [projectProgress, setProjectProgress] = useState(0);
  const [photoProject, setPhotoProject] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [updateProject, setUpdateProject] = useState(null);
  const [updateTitle, setUpdateTitle] = useState("");
  const [updateDescription, setUpdateDescription] = useState("");
  const [expenseProject, setExpenseProject] = useState(null);
  const [expenseDescription, setExpenseDescription] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [paymentProject, setPaymentProject] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [commissionProject, setCommissionProject] = useState(null);
  const [commissionRate, setCommissionRate] = useState("5");
  const [commissionPaymentProject, setCommissionPaymentProject] = useState(null);
  const [commissionPaymentAmount, setCommissionPaymentAmount] = useState("");
  const [commissionPaymentMethod, setCommissionPaymentMethod] = useState("");
  const [commissionPaymentReference, setCommissionPaymentReference] = useState("");
  const [commissionPaymentNotes, setCommissionPaymentNotes] = useState("");
  const [commissionHistoryProject, setCommissionHistoryProject] = useState(null);

  const updateProjectInState = (updatedProject) => {
    setProjects((current) =>
      current.map((project) =>
        project._id === updatedProject._id ? updatedProject : project
      )
    );
    setCommissionHistoryProject((current) =>
      current?._id === updatedProject._id ? updatedProject : current
    );
    setCommissionPaymentProject((current) =>
      current?._id === updatedProject._id ? updatedProject : current
    );
    setCommissionProject((current) =>
      current?._id === updatedProject._id ? updatedProject : current
    );
  };

  const handleChange = ({ target: { name, value } }) =>
    setFormData((current) => ({ ...current, [name]: value }));

  const createProject = async () => {
    const budget = Number(formData.budget);
    const rate = Number(formData.commissionRate);
    if (!formData.projectName.trim()) return alert("Project name is required.");
    if (!formData.client) return alert("Select a client.");
    if (!formData.projectLocation.trim()) return alert("Project location is required.");
    if (!formData.projectType.trim()) return alert("Project type is required.");
    if (!Number.isFinite(budget) || budget < 0) return alert("Enter a valid budget.");
    if (!Number.isFinite(rate) || rate < 5 || rate > 10) return alert("Commission must be 5% to 10%.");

    try {
      const project = await adminFetch(API_URL, {
        method: "POST",
        body: JSON.stringify({
          ...formData,
          projectName: formData.projectName.trim(),
          projectLocation: formData.projectLocation.trim(),
          projectType: formData.projectType.trim(),
          notes: formData.notes.trim(),
          budget,
          commissionRate: rate,
        }),
      });
      setProjects((current) => [project, ...current]);
      setShowModal(false);
      setFormData(initialProjectForm);
      alert("Project created successfully!");
    } catch (error) {
      alert(error.message || "Unable to create project");
    }
  };

  const openAssignModal = (project) => {
    setSelectedProject(project);
    setSelectedWorkers(
      project.assignedWorkers?.map((worker) =>
        typeof worker === "string" ? worker : worker._id
      ) || []
    );
  };

  const saveWorkers = async () => {
    if (!selectedProject?._id) return;
    try {
      const project = await adminFetch(`${API_URL}/${selectedProject._id}/assign-workers`, {
        method: "PUT",
        body: JSON.stringify({ assignedWorkers: selectedWorkers }),
      });
      updateProjectInState(project);
      setSelectedProject(null);
      setSelectedWorkers([]);
      alert("Workers assigned successfully!");
    } catch (error) {
      alert(error.message || "Unable to assign workers");
    }
  };

  const saveProgress = async () => {
    const progress = Number(projectProgress);
    if (!progressProject?._id) return;
    if (!Number.isFinite(progress) || progress < 0 || progress > 100) return alert("Progress must be 0 to 100.");
    try {
      const project = await adminFetch(`${API_URL}/${progressProject._id}/update-progress`, {
        method: "PUT",
        body: JSON.stringify({ projectStatus, progress }),
      });
      updateProjectInState(project);
      setProgressProject(null);
      alert("Progress updated!");
    } catch (error) {
      alert(error.message || "Unable to update progress");
    }
  };

  const uploadPhoto = async () => {
    if (!photoProject?._id || !photo) return alert("Select a photo first.");
    const data = new FormData();
    data.append("photo", photo);
    try {
      const project = await adminFetch(`${API_URL}/${photoProject._id}/upload-photo`, {
        method: "PUT",
        body: data,
      });
      updateProjectInState(project);
      setPhotoProject(null);
      setPhoto(null);
      alert("Photo uploaded!");
    } catch (error) {
      alert(error.message || "Unable to upload photo");
    }
  };

  const saveUpdate = async () => {
    if (!updateProject?._id) return;
    if (!updateTitle.trim() || !updateDescription.trim()) return alert("Enter a title and description.");
    try {
      const project = await adminFetch(`${API_URL}/${updateProject._id}/add-update`, {
        method: "PUT",
        body: JSON.stringify({ title: updateTitle.trim(), description: updateDescription.trim() }),
      });
      updateProjectInState(project);
      setUpdateProject(null);
      setUpdateTitle("");
      setUpdateDescription("");
      alert("Project update added!");
    } catch (error) {
      alert(error.message || "Unable to add update");
    }
  };

  const saveExpense = async () => {
    const amount = Number(expenseAmount);
    if (!expenseProject?._id) return;
    if (!expenseDescription.trim() || !Number.isFinite(amount) || amount <= 0) return alert("Enter a valid description and amount.");
    try {
      const project = await adminFetch(`${API_URL}/${expenseProject._id}/add-expense`, {
        method: "PUT",
        body: JSON.stringify({ description: expenseDescription.trim(), amount }),
      });
      updateProjectInState(project);
      setExpenseProject(null);
      setExpenseDescription("");
      setExpenseAmount("");
      alert("Expense added!");
    } catch (error) {
      alert(error.message || "Unable to add expense");
    }
  };

  const savePayment = async () => {
    const amount = Number(paymentAmount);
    if (!paymentProject?._id) return;
    if (!Number.isFinite(amount) || amount <= 0 || !paymentMethod.trim() || !paymentReference.trim()) return alert("Enter valid payment details.");
    try {
      const project = await adminFetch(`${API_URL}/${paymentProject._id}/add-payment`, {
        method: "PUT",
        body: JSON.stringify({ amount, method: paymentMethod.trim(), reference: paymentReference.trim() }),
      });
      updateProjectInState(project);
      setPaymentProject(null);
      setPaymentAmount("");
      setPaymentMethod("");
      setPaymentReference("");
      alert("Payment added!");
    } catch (error) {
      alert(error.message || "Unable to add payment");
    }
  };

  const recalculateCommission = async () => {
    if (!commissionProject?._id) return;
    const rate = Number(commissionRate);
    if (!Number.isFinite(rate) || rate < 5 || rate > 10) return alert("Commission must be 5% to 10%.");
    try {
      const project = await adminFetch(`${API_URL}/${commissionProject._id}/commission/calculate`, {
        method: "PUT",
        body: JSON.stringify({ rate }),
      });
      updateProjectInState(project);
      setCommissionProject(null);
      alert("Commission recalculated!");
    } catch (error) {
      alert(error.message || "Unable to recalculate commission");
    }
  };

  const recordCommissionPayment = async () => {
    if (!commissionPaymentProject?._id) return;
    const amount = Number(commissionPaymentAmount);
    const outstanding = Number(commissionPaymentProject.commission?.outstandingAmount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return alert("Enter a valid amount.");
    if (amount > outstanding) return alert(`Payment cannot exceed ₵${money(outstanding)}.`);
    if (!commissionPaymentMethod.trim() || !commissionPaymentReference.trim()) return alert("Method and reference are required.");

    try {
      const project = await adminFetch(`${API_URL}/${commissionPaymentProject._id}/commission/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount,
          method: commissionPaymentMethod.trim(),
          reference: commissionPaymentReference.trim(),
          notes: commissionPaymentNotes.trim(),
        }),
      });
      updateProjectInState(project);
      setCommissionPaymentProject(null);
      setCommissionHistoryProject(project);
      setCommissionPaymentAmount("");
      setCommissionPaymentMethod("");
      setCommissionPaymentReference("");
      setCommissionPaymentNotes("");
      alert("Commission payment recorded successfully!");
    } catch (error) {
      alert(error.message || "Unable to record commission payment");
    }
  };

  const openCommissionHistory = (projectId) => {
    const project = projects.find((item) => item._id === projectId);
    if (!project) return alert("Unable to find the project.");
    setCommissionHistoryProject(project);
  };

  const approvePayment = async (projectId, requestId) => {
    try {
      const project = await adminFetch(`${API_URL}/${projectId}/approve-payment/${requestId}`, { method: "PUT" });
      updateProjectInState(project);
      alert("Payment approved!");
    } catch (error) {
      alert(error.message || "Unable to approve payment");
    }
  };

  const rejectPayment = async (projectId, requestId) => {
    const reason = window.prompt("Enter the rejection reason:");
    if (!reason?.trim()) return;
    try {
      const project = await adminFetch(`${API_URL}/${projectId}/reject-payment/${requestId}`, {
        method: "PUT",
        body: JSON.stringify({ reason: reason.trim() }),
      });
      updateProjectInState(project);
      alert("Payment request rejected.");
    } catch (error) {
      alert(error.message || "Unable to reject payment");
    }
  };

  const pendingPaymentRequests = projects.flatMap((project) =>
    (project.paymentRequests || []).filter((request) => request.status === "Pending").map((request) => ({ project, request }))
  );
  const rejectedPaymentRequests = projects.flatMap((project) =>
    (project.paymentRequests || []).filter((request) => request.status === "Rejected").map((request) => ({ project, request }))
  );
  const getResponse = (project, workerId) =>
    (project.workerResponses || []).find((response) => {
      const id = typeof response.worker === "string" ? response.worker : response.worker?._id;
      return id?.toString() === workerId?.toString();
    }) || { status: "Pending", respondedAt: null };
  const responseClass = (status) => status === "Accepted" ? "bg-green-100 text-green-700" : status === "Rejected" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700";
  const commissionClass = (status) => status === "Paid" ? "bg-green-100 text-green-700" : status === "Partially Paid" ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700";

  return (
    <>
      <div className="mb-10 rounded-xl bg-white p-6 shadow">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-2xl font-bold">Project Management</h2>
          <button onClick={() => setShowModal(true)} className="rounded bg-blue-600 px-4 py-2 text-white">Create Project</button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1500px]">
            <thead className="bg-gray-50"><tr>{["Project / Client","Status","Location","Budget","Commission","Workers","Worker Responses","Progress","Photos","Actions"].map((heading) => <th key={heading} className="p-4 text-left">{heading}</th>)}</tr></thead>
            <tbody>
              {projects.length ? projects.map((project) => {
                const commission = project.commission || {};
                return (
                  <tr key={project._id} className="border-t align-top">
                    <td className="p-4"><strong>{project.projectName}</strong><div className="text-sm text-gray-500">{project.client?.fullName || "No Client Assigned"}</div></td>
                    <td className="p-4">{project.projectStatus}</td>
                    <td className="p-4">{project.projectLocation}</td>
                    <td className="p-4">₵{money(project.budget)}</td>
                    <td className="min-w-64 p-4 text-sm">
                      <p><strong>Rate:</strong> {commission.rate || 5}%</p><p><strong>Total:</strong> ₵{money(commission.totalAmount)}</p><p><strong>Paid:</strong> ₵{money(commission.paidAmount)}</p><p><strong>Outstanding:</strong> ₵{money(commission.outstandingAmount)}</p>
                      <span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${commissionClass(commission.status)}`}>{commission.status || "Pending"}</span>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <button onClick={() => { setCommissionProject(project); setCommissionRate(String(commission.rate || 5)); }} className="rounded bg-slate-700 px-2 py-1 text-xs text-white">Recalculate</button>
                        <button disabled={Number(commission.outstandingAmount || 0) <= 0} onClick={() => { setCommissionPaymentProject(project); setCommissionPaymentAmount(""); setCommissionPaymentMethod(""); setCommissionPaymentReference(""); setCommissionPaymentNotes(""); }} className="rounded bg-green-700 px-2 py-1 text-xs text-white disabled:bg-gray-300">Record Payment</button>
                        <button onClick={() => openCommissionHistory(project._id)} className="rounded bg-indigo-700 px-2 py-1 text-xs text-white">History ({commission.payments?.length || 0})</button>
                      </div>
                    </td>
                    <td className="p-4">{project.assignedWorkers?.length || 0}</td>
                    <td className="min-w-64 p-4">{project.assignedWorkers?.length ? <div className="space-y-2">{project.assignedWorkers.map((worker) => { const id = typeof worker === "string" ? worker : worker._id; const response = getResponse(project, id); return <div key={id} className="rounded border bg-gray-50 p-3"><strong>{typeof worker === "string" ? "Assigned Worker" : worker.fullName}</strong><div><span className={`mt-2 inline-block rounded-full px-3 py-1 text-xs ${responseClass(response.status)}`}>{response.status}</span></div><p className="mt-2 text-xs text-gray-500">{response.respondedAt ? `Responded: ${new Date(response.respondedAt).toLocaleString("en-GB")}` : "Awaiting Worker response"}</p></div>; })}</div> : <span className="text-gray-500">No Workers assigned</span>}</td>
                    <td className="min-w-40 p-4"><div className="h-3 rounded-full bg-gray-200"><div className="h-3 rounded-full bg-green-600" style={{ width: `${project.progress || 0}%` }} /></div><span className="text-sm">{project.progress || 0}%</span></td>
                    <td className="p-4">{project.projectPhotos?.length || 0}</td>
                    <td className="min-w-56 p-4"><div className="flex flex-wrap gap-2"><button onClick={() => openAssignModal(project)} className="rounded bg-purple-600 px-3 py-1 text-white">Assign Workers</button><button onClick={() => { setProgressProject(project); setProjectStatus(project.projectStatus || "Planning"); setProjectProgress(project.progress || 0); }} className="rounded bg-blue-600 px-3 py-1 text-white">Update Progress</button><button onClick={() => setPhotoProject(project)} className="rounded bg-orange-600 px-3 py-1 text-white">Upload Photo</button><button onClick={() => setUpdateProject(project)} className="rounded bg-indigo-600 px-3 py-1 text-white">Add Update</button><button onClick={() => setExpenseProject(project)} className="rounded bg-yellow-600 px-3 py-1 text-white">Add Expense</button><button onClick={() => setPaymentProject(project)} className="rounded bg-emerald-600 px-3 py-1 text-white">Add Payment</button></div></td>
                  </tr>
                );
              }) : <tr><td colSpan="10" className="p-8 text-center text-gray-500">No projects found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && <Modal><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6"><h2 className="mb-4 text-2xl font-bold">Create Project</h2><div className="grid gap-4 md:grid-cols-2"><input name="projectName" value={formData.projectName} onChange={handleChange} placeholder="Project Name" className="rounded border p-3"/><select name="client" value={formData.client} onChange={handleChange} className="rounded border p-3"><option value="">Select Client</option>{diaspora.map((person) => <option key={person._id} value={person._id}>{person.fullName}</option>)}</select><input name="projectType" value={formData.projectType} onChange={handleChange} placeholder="Project Type" className="rounded border p-3"/><input name="projectLocation" value={formData.projectLocation} onChange={handleChange} placeholder="Location" className="rounded border p-3"/><input type="number" name="budget" value={formData.budget} onChange={handleChange} placeholder="Budget" className="rounded border p-3"/><select name="commissionRate" value={formData.commissionRate} onChange={handleChange} className="rounded border p-3">{[5,6,7,8,9,10].map((rate) => <option key={rate} value={rate}>{rate}% Commission</option>)}</select><input type="date" name="startDate" value={formData.startDate} onChange={handleChange} className="rounded border p-3"/><input type="date" name="expectedEndDate" value={formData.expectedEndDate} onChange={handleChange} className="rounded border p-3"/></div><textarea name="notes" value={formData.notes} onChange={handleChange} placeholder="Project Notes" className="mt-4 w-full rounded border p-3" rows="4"/><p className="mt-3 text-sm">Estimated commission: <strong>₵{money(Number(formData.budget) * Number(formData.commissionRate) / 100)}</strong></p><div className="mt-4 flex justify-end gap-3"><button onClick={() => setShowModal(false)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={createProject} className="rounded bg-green-600 px-4 py-2 text-white">Save Project</button></div></div></Modal>}

      {selectedProject && <Modal><div className="w-full max-w-xl rounded-xl bg-white p-6"><h2 className="text-2xl font-bold">Assign Workers</h2><p className="mb-4 text-gray-600">{selectedProject.projectName}</p><div className="max-h-80 space-y-2 overflow-y-auto">{workers.map((worker) => <label key={worker._id} className="flex items-center gap-3 rounded border p-3"><input type="checkbox" checked={selectedWorkers.includes(worker._id)} onChange={(event) => setSelectedWorkers((current) => event.target.checked ? [...current, worker._id] : current.filter((id) => id !== worker._id))}/><div><strong>{worker.fullName}</strong><p className="text-sm text-gray-500">{worker.profession}</p></div></label>)}</div><div className="mt-6 flex justify-end gap-3"><button onClick={() => setSelectedProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={saveWorkers} className="rounded bg-green-600 px-4 py-2 text-white">Save Assignment</button></div></div></Modal>}

      {commissionProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="text-2xl font-bold">Recalculate Commission</h2><p>{commissionProject.projectName}</p><select value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} className="mt-4 w-full rounded border p-3">{[5,6,7,8,9,10].map((rate) => <option key={rate}>{rate}</option>)}</select><p className="mt-3">New commission: <strong>₵{money(Number(commissionProject.budget) * Number(commissionRate) / 100)}</strong></p><div className="mt-5 flex justify-end gap-3"><button onClick={() => setCommissionProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={recalculateCommission} className="rounded bg-slate-700 px-4 py-2 text-white">Recalculate</button></div></div></Modal>}

      {commissionPaymentProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="text-2xl font-bold">Record Commission Payment</h2><p className="mb-4">Outstanding: <strong>₵{money(commissionPaymentProject.commission?.outstandingAmount)}</strong></p><input type="number" value={commissionPaymentAmount} onChange={(e) => setCommissionPaymentAmount(e.target.value)} placeholder="Amount" className="mb-3 w-full rounded border p-3"/><input value={commissionPaymentMethod} onChange={(e) => setCommissionPaymentMethod(e.target.value)} placeholder="Payment Method" className="mb-3 w-full rounded border p-3"/><input value={commissionPaymentReference} onChange={(e) => setCommissionPaymentReference(e.target.value)} placeholder="Reference" className="mb-3 w-full rounded border p-3"/><textarea value={commissionPaymentNotes} onChange={(e) => setCommissionPaymentNotes(e.target.value)} placeholder="Notes" className="w-full rounded border p-3"/><div className="mt-5 flex justify-end gap-3"><button onClick={() => setCommissionPaymentProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={recordCommissionPayment} className="rounded bg-green-700 px-4 py-2 text-white">Record Payment</button></div></div></Modal>}

      {commissionHistoryProject && <Modal><div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6"><h2 className="text-2xl font-bold">Commission History</h2><p className="mb-5 text-gray-600">{commissionHistoryProject.projectName}</p>{commissionHistoryProject.commission?.payments?.length ? <div className="space-y-3">{commissionHistoryProject.commission.payments.map((payment) => <div key={payment._id || `${payment.reference}-${payment.paidAt}`} className="rounded-lg border p-4"><div className="grid gap-2 text-sm md:grid-cols-2"><p><strong>Amount:</strong> ₵{money(payment.amount)}</p><p><strong>Method:</strong> {payment.method}</p><p><strong>Reference:</strong> {payment.reference}</p><p><strong>Date:</strong> {payment.paidAt ? new Date(payment.paidAt).toLocaleString("en-GB") : "Not recorded"}</p><p><strong>Recorded by:</strong> {payment.recordedBy?.fullName || "Admin"}</p></div>{payment.notes && <p className="mt-2 text-gray-600">{payment.notes}</p>}</div>)}</div> : <p className="text-gray-500">No commission payments recorded.</p>}<div className="mt-5 flex justify-end"><button onClick={() => setCommissionHistoryProject(null)} className="rounded bg-gray-600 px-4 py-2 text-white">Close</button></div></div></Modal>}

      {progressProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="mb-4 text-2xl font-bold">Update Progress</h2><select value={projectStatus} onChange={(e) => setProjectStatus(e.target.value)} className="mb-4 w-full rounded border p-3">{["Planning","Foundation","Block Work","Roofing","Electrical","Plumbing","Finishing","Completed"].map((status) => <option key={status}>{status}</option>)}</select><input type="number" min="0" max="100" value={projectProgress} onChange={(e) => setProjectProgress(e.target.value)} className="w-full rounded border p-3"/><div className="mt-4 flex justify-end gap-3"><button onClick={() => setProgressProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={saveProgress} className="rounded bg-green-600 px-4 py-2 text-white">Save</button></div></div></Modal>}
      {photoProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="mb-4 text-2xl font-bold">Upload Project Photo</h2><input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] || null)}/><div className="mt-4 flex justify-end gap-3"><button onClick={() => setPhotoProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={uploadPhoto} className="rounded bg-green-600 px-4 py-2 text-white">Upload</button></div></div></Modal>}
      {updateProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="mb-4 text-2xl font-bold">Add Project Update</h2><input value={updateTitle} onChange={(e) => setUpdateTitle(e.target.value)} placeholder="Title" className="mb-3 w-full rounded border p-3"/><textarea value={updateDescription} onChange={(e) => setUpdateDescription(e.target.value)} placeholder="Description" className="w-full rounded border p-3"/><div className="mt-4 flex justify-end gap-3"><button onClick={() => setUpdateProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={saveUpdate} className="rounded bg-green-600 px-4 py-2 text-white">Save</button></div></div></Modal>}
      {expenseProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="mb-4 text-2xl font-bold">Add Expense</h2><input value={expenseDescription} onChange={(e) => setExpenseDescription(e.target.value)} placeholder="Description" className="mb-3 w-full rounded border p-3"/><input type="number" value={expenseAmount} onChange={(e) => setExpenseAmount(e.target.value)} placeholder="Amount" className="w-full rounded border p-3"/><div className="mt-4 flex justify-end gap-3"><button onClick={() => setExpenseProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={saveExpense} className="rounded bg-green-600 px-4 py-2 text-white">Save</button></div></div></Modal>}
      {paymentProject && <Modal><div className="w-full max-w-md rounded-xl bg-white p-6"><h2 className="mb-4 text-2xl font-bold">Add Payment</h2><input type="number" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder="Amount" className="mb-3 w-full rounded border p-3"/><input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} placeholder="Payment Method" className="mb-3 w-full rounded border p-3"/><input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="Reference" className="w-full rounded border p-3"/><div className="mt-4 flex justify-end gap-3"><button onClick={() => setPaymentProject(null)} className="rounded bg-gray-500 px-4 py-2 text-white">Cancel</button><button onClick={savePayment} className="rounded bg-green-600 px-4 py-2 text-white">Save</button></div></div></Modal>}

      <PaymentRequestSection title="Pending Payment Requests" items={pendingPaymentRequests} empty="No pending payment requests.">{(project, request) => <div className="mt-4 flex gap-3"><button onClick={() => approvePayment(project._id, request._id)} className="rounded bg-green-600 px-4 py-2 text-white">Approve</button><button onClick={() => rejectPayment(project._id, request._id)} className="rounded bg-red-600 px-4 py-2 text-white">Reject</button></div>}</PaymentRequestSection>
      <PaymentRequestSection title="Rejected Payment Requests" items={rejectedPaymentRequests} empty="No rejected payment requests." />
    </>
  );
}
