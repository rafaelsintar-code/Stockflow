import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ZodSchema, ZodError } from 'zod';
import { Role } from '@prisma/client';
import { AuthRequest, JwtPayload } from '../types';
import { AppError } from '../utils/AppError';

// ─────────────────────────────────────────────────────────────────────────────
// AUTH — verifica JWT y adjunta req.user
// ─────────────────────────────────────────────────────────────────────────────
export const auth = (req: AuthRequest, _res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    return void next(new AppError('Token no proporcionado.', 401));
  }

  const token = authHeader.split(' ')[1];

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) return void next(new AppError('JWT_SECRET no configurado.', 500, false));

    const decoded = jwt.verify(token, secret) as JwtPayload;
    req.user = { userId: decoded.userId, email: decoded.email, role: decoded.role as Role };
    next();
  } catch (err) {
    next(new AppError(err instanceof jwt.TokenExpiredError ? 'El token ha expirado.' : 'Token inválido.', 401));
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// ROLE GUARD — restringe acceso por rol (usar después de auth)
// ─────────────────────────────────────────────────────────────────────────────
export const guard = (roles: Role[]) =>
  (req: AuthRequest, _res: Response, next: NextFunction): void => {
    if (!req.user)
      return void next(new AppError('Usuario no autenticado.', 401));
    if (!roles.includes(req.user.role))
      return void next(new AppError(`Acceso denegado. Se requiere rol: ${roles.join(' o ')}.`, 403));
    next();
  };

// ─────────────────────────────────────────────────────────────────────────────
// VALIDATE — valida body / params / query con un schema Zod
// ─────────────────────────────────────────────────────────────────────────────
type RequestPart = 'body' | 'params' | 'query';

export const validate = (schema: ZodSchema, part: RequestPart = 'body') =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[part]);
    if (!result.success) {
      const msg = result.error.issues
        .map(i => (i.path.length ? `[${i.path.join('.')}] ` : '') + i.message)
        .join('; ');
      return void next(new AppError(`Datos inválidos: ${msg}`, 400));
    }
    (req as any)[part] = result.data;
    next();
  };

// ─────────────────────────────────────────────────────────────────────────────
// RATE LIMITER — en memoria, sin dependencias externas
// ─────────────────────────────────────────────────────────────────────────────
interface RateEntry { count: number; resetAt: number; }

function makeLimiter(max: number, windowMs: number) {
  const store = new Map<string, RateEntry>();

  setInterval(() => {
    const now = Date.now();
    store.forEach((e, k) => { if (e.resetAt < now) store.delete(k); });
  }, windowMs * 2).unref(); // .unref() para no bloquear el cierre del proceso

  return (req: Request, _res: Response, next: NextFunction): void => {
    const ip =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() ||
      req.socket.remoteAddress ||
      'unknown';

    const now = Date.now();
    const entry = store.get(ip);

    if (!entry || entry.resetAt < now) {
      store.set(ip, { count: 1, resetAt: now + windowMs });
      return void next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retry = Math.ceil((entry.resetAt - now) / 1000);
      return void next(new AppError(`Demasiadas solicitudes. Intenta de nuevo en ${retry}s.`, 429));
    }
    next();
  };
}

// 20 intentos / 15 min → para endpoints de auth
export const authLimiter = makeLimiter(20, 15 * 60 * 1000);

// 300 req / min → límite general de la API
export const apiLimiter = makeLimiter(300, 60 * 1000);

// ─────────────────────────────────────────────────────────────────────────────
// SANITIZE — elimina claves con '$' o '.' del body (defensa en profundidad)
// ─────────────────────────────────────────────────────────────────────────────
function strip(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(strip);
  if (obj !== null && typeof obj === 'object')
    return Object.fromEntries(
      Object.entries(obj as Record<string, unknown>)
        .filter(([k]) => !k.startsWith('$') && !k.startsWith('.'))
        .map(([k, v]) => [k, strip(v)])
    );
  return obj;
}

export const sanitize = (req: Request, _res: Response, next: NextFunction): void => {
  if (req.body && typeof req.body === 'object') req.body = strip(req.body);
  next();
};
