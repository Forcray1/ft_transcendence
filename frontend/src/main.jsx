import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { ChatProvider } from "./context/ChatContext";
import { FriendsProvider } from "./context/FriendsContext";
import { SocketProvider } from "./context/SocketContext";
// Fonts of the design system, bundled with the app (no external font server).
// Latin subset only: it covers French accents (é, è, ç, œ...).
import "@fontsource/bungee/latin-400.css";
import "@fontsource/rubik/latin-400.css";
import "@fontsource/rubik/latin-500.css";
import "@fontsource/rubik/latin-700.css";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {/* Opt in to the React Router v7 behaviors now: removes the "Future Flag" console warnings. */}
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        {/* Inside AuthProvider: the socket opens when a user is logged in */}
        <SocketProvider>
          {/* Inside SocketProvider: friends' online status comes from the socket */}
          <FriendsProvider>
            {/* Inside FriendsProvider: chat notifications track socket messages */}
            <ChatProvider>
              <App />
            </ChatProvider>
          </FriendsProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
