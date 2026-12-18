import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { ErrorBanner } from "../components/ErrorBanner";
import { AuthArchitectural3D } from "../components/three/AuthArchitectural3D";
import { useAuth } from "../hooks/useAuth";
import { extractApiError } from "../utils/formatters";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.notice || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Email and password are required.");
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: trimmedEmail, password });
      const destination = location.state?.from?.pathname || "/dashboard";
      navigate(destination, { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Invalid email or password."));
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

          <h1 className="text-[28px] leading-[1.15] font-medium text-[#111827]">Sign in</h1>
          <p className="mt-1 text-sm text-[#4b5565]">
            Access your projects and policy-governed tasks
          </p>

          {notice && (
            <div className="mt-4 rounded-lg border border-[#16a34a]/25 bg-[#16a34a]/5 px-4 py-3 text-sm text-[#16a34a]">
              {notice}
            </div>
          )}

          {error && (
            <div className="mt-4">
              <ErrorBanner message={error} onDismiss={() => setError("")} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#4b5565] mb-2">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 transition-colors duration-150 ease-arth"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-medium text-[#4b5565] mb-2">
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full h-10 rounded-lg border border-[#111827]/12 bg-white px-3 text-sm text-[#111827] placeholder:text-[#9ca3af] focus:border-[#1d4ed8] focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 transition-colors duration-150 ease-arth"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 rounded-lg bg-[#111827] text-white text-sm font-medium inline-flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(17,24,39,0.05)] hover:bg-[#1f2937] disabled:opacity-50 transition-colors duration-150 ease-arth focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d4ed8]/40"
            >
              <span>{submitting ? "Signing in" : "Sign in"}</span>
              <ArrowRight size={16} strokeWidth={1.5} />
            </button>
          </form>

          <p className="mt-6 text-sm text-[#4b5565]">
            No account yet?{" "}
            <Link to="/register" className="font-medium text-[#1d4ed8] hover:underline">
              Create an account
            </Link>
          </p>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <AuthArchitectural3D />
          <div className="rounded-xl border border-[#111827]/8 bg-white p-5 space-y-2">
            <p className="text-sm font-medium text-[#111827]">
              Policy-Based Access Control
            </p>
            <p className="text-sm text-[#4b5565] leading-6">
              Every project, member invitation, and task transition is evaluated centrally against ownership, membership, and completion policies.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
