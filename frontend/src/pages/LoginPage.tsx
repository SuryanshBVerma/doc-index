import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch {
      setError("Invalid email or password");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f3ee] px-5 py-8 sm:px-8"><div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-10 lg:grid-cols-[1fr_0.8fr]"><div className="hidden lg:block"><p className="eyebrow mb-4">A calmer way to find what matters</p><h1 className="max-w-lg text-5xl font-semibold leading-tight tracking-[-0.04em] text-[#17212b]">Your documents, ready to reason with.</h1><p className="mt-5 max-w-md leading-7 text-slate-500">Search, share, and explore your local knowledge base with grounded answers and clear sources.</p></div><form onSubmit={handleSubmit} className="studio-card w-full p-7 sm:p-9">
        <p className="eyebrow mb-3">Doc-Index</p><h1 className="page-title mb-2">Welcome back</h1><p className="mb-7 text-sm text-slate-500">Sign in to continue to your document studio.</p>
        {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="eyebrow mb-2 block" htmlFor="email">
          Email
        </label>
        <input
          id="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mb-4 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-teal-500 focus:bg-white"
        />
        <label className="eyebrow mb-2 block" htmlFor="password">
          Password
        </label>
        <input
          id="password"
          type="password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-6 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-teal-500 focus:bg-white"
        />
        <button
          type="submit"
          disabled={submitting}
          className="min-h-12 w-full rounded-xl bg-[#d7a84f] font-semibold text-[#17212b] transition hover:bg-[#e7bd68] disabled:opacity-50"
        >
          {submitting ? "Signing in..." : "Sign in"}
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">
          No account?{" "}
          <Link to="/signup" className="font-semibold text-teal-700 hover:text-teal-900">
            Sign up
          </Link>
        </p>
      </form></div></div>
  );
}
