import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Wraps a page: logged-out visitors are sent to the login page.
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="text-muted">Chargement...</p>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
