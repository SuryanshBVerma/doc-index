export interface AuthUser {
  sub: number
  email: string
  iat?: number
  exp?: number
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}
