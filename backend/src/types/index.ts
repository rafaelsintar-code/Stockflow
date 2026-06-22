import { Request } from 'express';
import { Role, OrderStatus } from '@prisma/client';

export type { Role, OrderStatus };

export interface AuthPayload {
  userId: string;
  email: string;
  role: Role;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export interface JwtPayload {
  userId: string;
  email: string;
  role: Role;
  iat?: number;
  exp?: number;
}
