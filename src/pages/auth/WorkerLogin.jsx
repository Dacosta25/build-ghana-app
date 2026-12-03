import { Link } from "react-router-dom";

import PortalLoginLayout from "./PortalLoginLayout";
import PortalLoginForm from "./PortalLoginForm";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

export default function WorkerLogin() {
  return (
    <PortalLoginLayout
      portalName="Worker Portal"
      eyebrow="Construction professional network"
      heading="Build your reputation through verified project opportunities."
      description="Manage your worker profile, view assigned construction projects and keep your professional information up to date."
      theme="green"
      features={[
        {
          title: "Verified profile",
          description:
            "Present your approved skills and experience.",
        },
        {
          title: "Project opportunities",
          description:
            "Access suitable diaspora-funded construction projects.",
        },
        {
          title: "Work updates",
          description:
            "Review assignments and submit project progress.",
        },
        {
          title: "Professional growth",
          description:
            "Build a trusted record across completed projects.",
        },
      ]}
    >
      <div className="space-y-5">
        <PortalLoginForm
          title="Worker sign-in"
          description="Access your worker profile, project assignments and work updates."
          endpoint={`${API_URL}/worker/auth/login`}
          portalPath="/worker"
          registrationPath="/worker-register"
          registrationLabel="Register as a construction worker"
          tokenStorageKey="workerToken"
          accountStorageKey="worker"
          accountResponseKey="worker"
          accent="green"
        />

        <div className="text-center">
          <Link
            to="/forgot-password?accountType=worker"
            className="inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-bold text-emerald-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus:outline-none focus:ring-4 focus:ring-emerald-100"
          >
            Forgot your password?
          </Link>
        </div>
      </div>
    </PortalLoginLayout>
  );
}
