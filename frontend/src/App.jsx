import { Navigate, Route, Routes } from "react-router-dom";
import ConnectionBanner from "./components/ConnectionBanner";
import ChatToast from "./components/ChatToast";
import Footer from "./components/Footer";
import NavBar from "./components/NavBar";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuth } from "./context/AuthContext";
import ChatPage from "./pages/ChatPage";
import EditProfilePage from "./pages/EditProfilePage";
import FriendsPage from "./pages/FriendsPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import LobbyPage from "./pages/LobbyPage";
import LoginPage from "./pages/LoginPage";
import PrivacyPage from "./pages/PrivacyPage";
import ProfilePage from "./pages/ProfilePage";
import RegisterPage from "./pages/RegisterPage";
import RoomPage from "./pages/RoomPage";
import TermsPage from "./pages/TermsPage";

// Pages that need a logged-in user.
const PRIVATE_ROUTES = [
  { path: "/", page: <LobbyPage /> },
  { path: "/room/:code", page: <RoomPage /> },
  { path: "/profile/:name", page: <ProfilePage /> },
  { path: "/settings/profile", page: <EditProfilePage /> },
  { path: "/friends", page: <FriendsPage /> },
  { path: "/leaderboard", page: <LeaderboardPage /> },
  { path: "/chat", page: <ChatPage /> },
  { path: "/chat/dm/:name", page: <ChatPage /> },
];

export default function App() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-screen flex-col">
      <NavBar />
      {user && <ConnectionBanner />}
      {user && <ChatToast />}
      {/* Wide enough for the lobby and the game; narrow pages set their own max width. */}
      <main className="mx-auto my-8 w-full max-w-6xl flex-1 px-4 sm:my-12 sm:px-6">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          {/* Public legal pages: not wrapped in ProtectedRoute, and before the "*" route */}
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          {PRIVATE_ROUTES.map(({ path, page }) => (
            <Route key={path} path={path} element={<ProtectedRoute>{page}</ProtectedRoute>} />
          ))}
          {/* Any other URL: go to the lobby, or to the login page */}
          <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}