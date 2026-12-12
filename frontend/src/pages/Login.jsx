import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Activity, Lock, Mail } from "lucide-react";
import { apiRequest, setAuthSession } from "../services/api";

const DEMO_ACCOUNTS = [
  { label: "Receptionist", email: "receptionist@clinic.local" },
  { label: "Triage Nurse", email: "triage@clinic.local" },
  { label: "Duty Doctor (Dr. Johnson)", email: "doctor@clinic.local" },
  { label: "Clinic Admin", email: "admin@clinic.local" },
];

export function getDefaultRouteForUser(user) {
  if (!user) return "/login";
  if (user.role === "Duty Doctor") {
    return user.doctorId ? `/doctor/${user.doctorId}` : "/login";
  }
  return "/schedule";
}

export default function Login({ user, onLoginSuccess }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (user) {
    return <Navigate to={getDefaultRouteForUser(user)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setAuthSession(data.token, data.user);
      onLoginSuccess(data.user);
      navigate(getDefaultRouteForUser(data.user), { replace: true });
    } catch (err) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = (demoEmail) => {
    setEmail(demoEmail);
    setPassword("Pass1234!");
    setError("");
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0f1b2d 0%, #1e3a5f 100%)",
        padding: "20px",
      }}
    >
      <div className="card" style={{ width: "100%", maxWidth: "430px", padding: "28px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
          <div
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "8px",
              background: "#2563eb",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Activity size={20} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "1.2rem", color: "#0f172a" }}>HealthCare Operations</h1>
            <p style={{ margin: 0, fontSize: "0.82rem", color: "#64748b" }}>
              Doctor Shift &amp; Walk-in Triage Board
            </p>
          </div>
        </div>

        <hr style={{ border: "none", borderTop: "1px solid #e2e8f0", margin: "16px 0" }} />

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: "14px" }}>
            <label className="form-label" htmlFor="login-email">
              Staff Email
            </label>
            <div style={{ position: "relative" }}>
              <Mail
                size={16}
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#94a3b8",
                }}
              />
              <input
                id="login-email"
                type="email"
                className="form-input"
                style={{ paddingLeft: "34px" }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@clinic.local"
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div style={{ marginBottom: "18px" }}>
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <div style={{ position: "relative" }}>
              <Lock
                size={16}
                style={{
                  position: "absolute",
                  left: "10px",
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "#94a3b8",
                }}
              />
              <input
                id="login-password"
                type="password"
                className="form-input"
                style={{ paddingLeft: "34px" }}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                required
                autoComplete="current-password"
              />
            </div>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: "100%", padding: "10px" }}
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div
          style={{
            marginTop: "18px",
            paddingTop: "14px",
            borderTop: "1px solid #e2e8f0",
          }}
        >
          <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "#64748b", marginBottom: "8px" }}>
            Demo Staff Accounts (password: Pass1234!)
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px" }}>
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fillDemoAccount(acc.email)}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
