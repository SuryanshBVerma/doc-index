import { useState, type FormEvent } from 'react'
import { login, signup } from '../auth.js'

interface LoginProps {
  onLoggedIn: () => void
}

export default function Login({ onLoggedIn }: LoginProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      if (mode === 'signup') {
        await signup(email, password)
      } else {
        await login(email, password)
      }
      onLoggedIn()
    } catch (err) {
      setError(err instanceof Error ? err.message : `${mode === 'signup' ? 'signup' : 'login'} failed`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100">
      <form
        onSubmit={submit}
        className="flex w-80 flex-col gap-3 rounded-lg bg-white p-8 shadow-md"
      >
        <h1 className="mb-2 text-xl font-semibold text-slate-800">PageIndex RAG</h1>
        <div className="mb-1 flex rounded bg-slate-100 p-1 text-sm">
          <button
            type="button"
            onClick={() => {
              setMode('signin')
              setError('')
            }}
            className={`flex-1 rounded py-1 ${mode === 'signin' ? 'bg-white font-semibold text-blue-800 shadow-sm' : 'text-slate-600'}`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup')
              setError('')
            }}
            className={`flex-1 rounded py-1 ${mode === 'signup' ? 'bg-white font-semibold text-blue-800 shadow-sm' : 'text-slate-600'}`}
          >
            Sign up
          </button>
        </div>
        <label className="flex flex-col gap-1 text-sm text-slate-700">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="rounded border border-slate-300 p-2 focus:border-blue-600 focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-700">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={mode === 'signup' ? 8 : undefined}
            className="rounded border border-slate-300 p-2 focus:border-blue-600 focus:outline-none"
          />
          {mode === 'signup' && <span className="text-xs text-slate-500">At least 8 characters.</span>}
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-blue-800 py-2 text-white hover:bg-blue-900 disabled:opacity-60"
        >
          {loading
            ? mode === 'signup'
              ? 'Creating account…'
              : 'Signing in…'
            : mode === 'signup'
              ? 'Create account'
              : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
