import { Link } from "react-router-dom";

import PortalLoginLayout from "./PortalLoginLayout";
import PortalLoginForm from "./PortalLoginForm";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000/api";

export default function Login() {
  return (
    <PortalLoginLayout
      portalName="Client Portal"
      eyebrow="Diaspora construction portal"
      heading="Build in Ghana with confidence from anywhere."
      description="Monitor your construction project, review progress updates and stay connected with the GoBuild Ghana project team."
      theme="blue"
      features={[
        {
          title: "Project visibility",
          description:
            "View project progress and construction updates.",
        },
        {
          title: "Payment tracking",
          description:
            "Review verification and project payment records.",
        },
        {
          title: "Verified professionals",
          description:
            "Work with approved construction professionals.",
        },
        {
          title: "Direct support",
          description:
            "Stay connected with the project management team.",
        },
      ]}
    >
      <div className="space-y-5">
        <PortalLoginForm
          title="Client sign-in"
          description="Access your projects, payments and construction updates."
          endpoint={`${API_URL}/auth/login`}
          portalPath="/client"
          registrationPath="/diaspora-register"
          registrationLabel="Register as a diaspora client"
          tokenStorageKey="token"
          accountStorageKey="client"
          accountResponseKey="client"
          accent="blue"
        />

        <div className="text-center">
          <Link
            to="/forgot-password?accountType=client"
            className="inline-flex items-center justify-center rounded-lg px-3 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100"
          >
            Forgot your password?
          </Link>
        </div>
      </div>
    </PortalLoginLayout>
  );
}
