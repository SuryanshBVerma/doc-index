const TOKEN_KEY = 'pageindex_token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

async function requestToken(path: string, email: string, password: string): Promise<string> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || 'request failed')
  }
  const { token } = await res.json()
  setToken(token)
  return token
}

export async function login(email: string, password: string): Promise<string> {
  return requestToken('/api/auth/login', email, password)
}

export async function signup(email: string, password: string): Promise<string> {
  return requestToken('/api/auth/signup', email, password)
}

export async function authedFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const token = getToken()
  const res = await fetch(path, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: token ? `Bearer ${token}` : '',
    },
  })
  if (res.status === 401) clearToken()
  return res
}
