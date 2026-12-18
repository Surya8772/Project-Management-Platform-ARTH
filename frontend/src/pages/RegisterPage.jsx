import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { AuthArchitectural3D } from "../components/three/AuthArchitectural3D";
import { useAuth } from "../hooks/useAuth";
import { extractApiError } from "../utils/formatters";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedEmail || !password || !confirmPassword) {
      setError("All fields are required.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({ name: trimmedName, email: trimmedEmail, password });
      navigate("/login", {
        replace: true,
        state: { notice: "Account created. Sign in with your email and password." },
      });
    } catch (err) {
      setError(extractApiError(err, "Unable to create account."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa] flex items-center justify-center p-6 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 rounded-2xl border border-[#111827]/8 bg-white p-6 sm:p-8 arth-enter">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-7 w-7 rounded-md bg-[#111827] text-white flex items-center justify-center">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <rect x="2" y="2" width="5" height="5" stroke="currentColor" strokeWidth="1.5" />
                <rect x="9" y="2" width="5" height="12" stroke="currentColor" strokeWidth="1.5" />
                <rect x="2" y="9" width="5" height="5" fill="currentColor" />
              </svg>
            </div>
            <span className="text-base font-semibold leading-none text-[#111827]">ARTH</span>
          </div>

          <h1 className="text-[28px] leading-[1.15] font-medium text-[#111827]">Create account</h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Set up your workspace credentials
          </p>

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} onDismiss={() => setError("")} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="reg-name" className="block text-xs font-medium text-[#4b5565] mb-2">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 transition-colors duration-150 ease-arth"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="block text-xs font-medium text-[#4b5565] mb-2">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 transition-colors duration-150 ease-arth"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="block text-xs font-medium text-[#4b5565] mb-2">
                Password
              </label>
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 transition-colors duration-150 ease-arth"
              />
            </div>

            <div>
              <label htmlFor="reg-confirm" className="block text-xs font-medium text-[#4b5565] mb-2">
                Confirm password
              </label>
              <input
                id="reg-confirm"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat password"
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 transition-colors duration-150 ease-arth"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-[#111827] text-white text-sm font-medium inline-flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] disabled:opacity-50 transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              <span>{submitting ? "Creating account" : "Create account"}</span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </form>

          <p className="mt-6 text-sm text-[#4b5565]">
            Already registered?{" "}
            <Link to="/login" className="font-medium text-[#1d4ed8] hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <AuthArchitectural3D />
          <div className="rounded-xl border border-[#111827]/8 bg-white p-5 space-y-2">
            <p className="text-sm font-medium text-[#111827]">
              Scoped by project membership
            </p>
            <p className="text-sm text-[#4b5565] leading-6">
              Passwords are stored with Argon2 hashing, sessions issue short-lived JWT access tokens, and dashboard queries expose only projects you belong to.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
