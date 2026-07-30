import jwt from "jsonwebtoken";

import { config } from "../config";

export type TokenType = "access" | "refresh";

export interface TokenPayload {
  sub: string;
  email: string;
  type: TokenType;
}

export function signAccessToken(userId: string, email: string): string {
  const payload: TokenPayload = { sub: userId, email, type: "access" };
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtAccessTtl } as jwt.SignOptions);
}

export function signRefreshToken(userId: string, email: string): string {
  const payload: TokenPayload = { sub: userId, email, type: "refresh" };
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.jwtRefreshTtl } as jwt.SignOptions);
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, config.jwtSecret) as TokenPayload;
}
