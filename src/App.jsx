import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import PublicChatWidget from "./components/chat/PublicChatWidget";
import HomePage from "./pages/HomePage";
import DiasporaRegistration from "./pages/DiasporaRegistration";
import WorkerRegistration from "./pages/WorkerRegistration";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ClientPortal from "./pages/clients/ClientPortal";
import ProjectDetails from "./pages/clients/ProjectDetails";
import Login from "./pages/auth/Login";
import WorkerLogin from "./pages/auth/WorkerLogin";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import WorkerPortal from "./pages/workersPortal/WorkerPortal";
import ProtectedRoute from "./components/ProtectedRoute";
import AdminLogin from "./pages/admin/AdminLogin";
import AdminProtectedRoute from "./components/admin/AdminProtectedRoute";

function PublicChatVisibility() {
  const location = useLocation();

  const hidden =
    location.pathname.startsWith("/admin") ||
    location.pathname.startsWith("/client") ||
    location.pathname === "/worker";

  return hidden
    ? null
    : <PublicChatWidget />;
}

function WorkerProtectedRoute({ children }) {
  const token =
    localStorage.getItem("workerToken") ||
    localStorage.getItem("token");

  let worker = null;

  try {
    const storedWorker =
      localStorage.getItem("worker");

    worker = storedWorker
      ? JSON.parse(storedWorker)
      : null;
  } catch {
    worker = null;
  }

  if (!token || !worker?._id) {
    return (
      <Navigate
        to="/worker/login"
        replace
      />
    );
  }

  if (
    worker.role &&
    worker.role !== "worker"
  ) {
    return (
      <Navigate
        to="/worker/login"
        replace
      />
    );
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<HomePage />}
        />

        <Route
          path="/diaspora-register"
          element={<DiasporaRegistration />}
        />

        <Route
          path="/worker-register"
          element={<WorkerRegistration />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/worker/login"
          element={<WorkerLogin />}
        />

        <Route
          path="/admin/login"
          element={<AdminLogin />}
        />

        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminDashboard />
            </AdminProtectedRoute>
          }
        />

        <Route
          path="/client"
          element={
            <ProtectedRoute>
              <ClientPortal />
            </ProtectedRoute>
          }
        />

        <Route
          path="/client/project/:id"
          element={
            <ProtectedRoute>
              <ProjectDetails />
            </ProtectedRoute>
          }
        />

        <Route
          path="/worker"
          element={
            <WorkerProtectedRoute>
              <WorkerPortal />
            </WorkerProtectedRoute>
          }
        />

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />
      </Routes>

      <PublicChatVisibility />
    </BrowserRouter>
  );
}

export default App;
