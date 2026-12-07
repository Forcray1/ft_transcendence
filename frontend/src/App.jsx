import { Navigate, Route, Routes } from "react-router-dom";
import Footer from "./components/Footer";
import NavBar from "./components/NavBar";
import ProtectedRoute from "./components/ProtectedRoute";
import { profilePath } from "./api/users";
import { useAuth } from "./context/AuthContext";
import EditProfilePage from "./pages/EditProfilePage";
import LoginPage from "./pages/LoginPage";
import PrivacyPage from "./pages/PrivacyPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";

export default function App() {
  const { user } = useAuth();

  return (
    <>
      <NavBar />
      <main className="container">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          {/* Public legal pages: not wrapped in ProtectedRoute, and before the "*" route */}
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route
            path="/profile/:name"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings/profile"
            element={
              <ProtectedRoute>
                <EditProfilePage />
              </ProtectedRoute>
            }
          />
          {/* Any other URL: go to the profile, or to the login page */}
          <Route
            path="*"
            element={<Navigate to={user ? profilePath(user.display_name) : "/login"} replace />}
          />
        </Routes>
      </main>
      <Footer />
    </>
  );
}