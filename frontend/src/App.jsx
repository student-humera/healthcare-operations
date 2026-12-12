import React, { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  Activity,
  CalendarDays,
  ClipboardPlus,
  ListOrdered,
  LogOut,
  ShieldAlert,
  Stethoscope,
} from "lucide-react";
import {
  apiRequest,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
} from "./services/api";
import Login, { getDefaultRouteForUser } from "./pages/Login";
import Schedule from "./pages/Schedule";
import Triage from "./pages/Triage";
import Queue from "./pages/Queue";
import DoctorStation from "./pages/DoctorStation";

const PAGE_TITLES = [
  { prefix: "/schedule", title: "Doctor Shift Availability" },
  { prefix: "/triage", title: "Patient Intake & Triage" },
  { prefix: "/queue", title: "Live Patient Queue" },
  { prefix: "/doctor", title: "Doctor Station" },
];

function AccessDenied({ user, message }) {
  const navigate = useNavigate();
  return (
    <div
      className="card"
      style={{ maxWidth: "520px", margin: "40px auto", textAlign: "center", padding: "32px" }}
    >
      <ShieldAlert size={42} color="#dc2626" style={{ marginBottom: "10px" }} />
      <h2 style={{ margin: "0 0 8px", color: "#991b1b" }}>Access Denied</h2>
      <p style={{ margin: "0 0 18px", color: "#475569", fontSize: "0.92rem" }}>
        {message ||
          `Your role (${user.role}) does not have permission to view this page.`}
      </p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => navigate(getDefaultRouteForUser(user), { replace: true })}
      >
        Return to Permitted Page
      </button>
    </div>
  );
}

function ProtectedRoute({ user, allowedRoles, checkDoctorId = false, children }) {
  const { id } = useParams();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <AccessDenied user={user} />;
  }

  if (checkDoctorId && user.role === "Duty Doctor") {
    if (!user.doctorId || String(user.doctorId) !== String(id)) {
      return (
        <AccessDenied
          user={user}
          message="Access Denied: Duty Doctors may only access their own assigned Doctor Station."
        />
      );
    }
  }

  return children;
}

function AppShell({ user, onLogout, children }) {
  const location = useLocation();
  const titleObj = PAGE_TITLES.find((p) => location.pathname.startsWith(p.prefix));
  const pageTitle = titleObj ? titleObj.title : "HealthCare Operations";

  const navItems =
    user.role === "Duty Doctor"
      ? [
          {
            to: `/doctor/${user.doctorId}`,
            label: "Doctor Station",
            icon: <Stethoscope size={17} />,
          },
        ]
      : [
          { to: "/schedule", label: "Schedule", icon: <CalendarDays size={17} /> },
          { to: "/triage", label: "Triage", icon: <ClipboardPlus size={17} /> },
          { to: "/queue", label: "Queue", icon: <ListOrdered size={17} /> },
        ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Activity size={20} color="#60a5fa" />
          <span>HealthCare</span>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => {
            const isActive = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`sidebar-link ${isActive ? "active" : ""}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div style={{ fontWeight: 600, color: "#e2e8f0" }}>{user.name}</div>
          <div style={{ fontSize: "0.76rem", marginTop: "2px" }}>{user.role}</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <h1 className="topbar-title">{pageTitle}</h1>

          <div className="topbar-user">
            <span className="role-pill">{user.role}</span>
            <span style={{ fontSize: "0.88rem", fontWeight: 600, color: "#334155" }}>
              {user.name}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onLogout}
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => getStoredUser());
  const [checkingSession, setCheckingSession] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }

    let active = true;
    apiRequest("/auth/me")
      .then((res) => {
        if (!active) return;
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        clearAuthSession();
        setUser(null);
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    setUser(null);
  };

  if (checkingSession) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#475569" }}>
        Verifying session...
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={<Login user={user} onLoginSuccess={setUser} />}
      />

      <Route
        path="/schedule"
        element={
          user ? (
            <AppShell user={user} onLogout={handleLogout}>
              <ProtectedRoute
                user={user}
                allowedRoles={["Receptionist", "Triage Nurse", "Clinic Admin"]}
              >
                <Schedule user={user} />
              </ProtectedRoute>
            </AppShell>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/triage"
        element={
          user ? (
            <AppShell user={user} onLogout={handleLogout}>
              <ProtectedRoute
                user={user}
                allowedRoles={["Receptionist", "Triage Nurse", "Clinic Admin"]}
              >
                <Triage user={user} />
              </ProtectedRoute>
            </AppShell>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/queue"
        element={
          user ? (
            <AppShell user={user} onLogout={handleLogout}>
              <ProtectedRoute
                user={user}
                allowedRoles={["Receptionist", "Triage Nurse", "Clinic Admin"]}
              >
                <Queue user={user} />
              </ProtectedRoute>
            </AppShell>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/doctor/:id"
        element={
          user ? (
            <AppShell user={user} onLogout={handleLogout}>
              <ProtectedRoute
                user={user}
                allowedRoles={["Duty Doctor"]}
                checkDoctorId
              >
                <DoctorStation user={user} />
              </ProtectedRoute>
            </AppShell>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />

      <Route
        path="/"
        element={
          <Navigate
            to={user ? getDefaultRouteForUser(user) : "/login"}
            replace
          />
        }
      />

      <Route
        path="*"
        element={
          user ? (
            <AppShell user={user} onLogout={handleLogout}>
              <AccessDenied user={user} message="Page not found or access not permitted." />
            </AppShell>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
    </Routes>
  );
}
