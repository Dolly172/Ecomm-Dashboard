import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export interface AuthUser {
  userId: string;
  email: string;
}

export interface AuthRequest extends Request {
  user?: AuthUser;
}

const JWT_SECRET = process.env.JWT_SECRET ?? "change-me-in-production";

export function createToken(payload: AuthUser) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "1d" });
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : undefined;
  if (!token) {
    return res.status(401).json({ message: "Unauthorized: missing token" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = { userId: decoded.userId, email: decoded.email };
    return next();
  } catch {
    return res.status(401).json({ message: "Unauthorized: invalid token" });
  }
}
