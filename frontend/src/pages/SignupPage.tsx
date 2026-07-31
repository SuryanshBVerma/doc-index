import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../auth/AuthContext";

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signup(email, password, name);
      navigate("/");
    } catch {
      setError("Could not create account. The email may already be registered.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f3ee] px-5 py-8 sm:px-8"><div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-10 lg:grid-cols-[1fr_0.8fr]"><div className="hidden lg:block"><p className="eyebrow mb-4">Start with your knowledge</p><h1 className="max-w-lg text-5xl font-semibold leading-tight tracking-[-0.04em] text-[#17212b]">A private home for the things you know.</h1><p className="mt-5 max-w-md leading-7 text-slate-500">Create an account, add your documents, and invite a team when you are ready to share.</p></div><form onSubmit={handleSubmit} className="studio-card w-full p-7 sm:p-9">
        <p className="eyebrow mb-3">Doc-Index</p><h1 className="page-title mb-2">Create your account</h1><p className="mb-7 text-sm text-slate-500">Set up your workspace for local document search.</p>
        {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <label className="eyebrow mb-2 block" htmlFor="name">
          Name
        </label>
        <input
          id="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mb-4 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-teal-500 focus:bg-white"
        />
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
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-6 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm outline-none focus:border-teal-500 focus:bg-white"
        />
        <button
          type="submit"
          disabled={submitting}
          className="min-h-12 w-full rounded-xl bg-[#d7a84f] font-semibold text-[#17212b] transition hover:bg-[#e7bd68] disabled:opacity-50"
        >
          {submitting ? "Creating account..." : "Sign up"}
        </button>
        <p className="mt-5 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-teal-700 hover:text-teal-900">
            Sign in
          </Link>
        </p>
      </form></div></div>
  );
}
