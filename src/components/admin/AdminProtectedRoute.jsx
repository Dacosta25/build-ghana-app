import { Navigate } from "react-router-dom";

export default function AdminProtectedRoute({
  children,
}) {
  const adminToken =
    localStorage.getItem("adminToken");

  const storedAdmin =
    localStorage.getItem("admin");

  if (!adminToken || !storedAdmin) {
    return (
      <Navigate
        to="/admin/login"
        replace
      />
    );
  }

  try {
    const admin = JSON.parse(storedAdmin);

    if (admin.role !== "admin") {
      localStorage.removeItem("adminToken");
      localStorage.removeItem("admin");

      return (
        <Navigate
          to="/admin/login"
          replace
        />
      );
    }
  } catch (error) {
    console.error(
      "Invalid stored admin information:",
      error
    );

    localStorage.removeItem("adminToken");
    localStorage.removeItem("admin");

    return (
      <Navigate
        to="/admin/login"
        replace
      />
    );
  }

  return children;
}