import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';

import authRoutes     from './modules/auth/auth.routes';
import productRoutes  from './modules/products/product.routes';
import orderRoutes    from './modules/orders/order.routes';
import categoryRoutes from './modules/categories/category.routes';
import userRoutes     from './modules/users/user.routes';

import { auth, guard, sanitize, authLimiter, apiLimiter } from './middlewares/security';
import { errorHandler } from './middlewares/errorHandler';
import { productController } from './modules/products/product.controller';
import { prisma } from './config/database';
import { AppError } from './utils/AppError';

const app  = express();
const PORT = process.env.PORT ?? 3000;

// ── CORS ──────────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.FRONTEND_URL ?? 'http://localhost:5173')
  .split(',')
  .map(o => o.trim());

app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    cb(new Error(`Origin "${origin}" no está permitido por CORS.`));
  },
  credentials: true,
}));

// ── Cabeceras de seguridad ────────────────────────────────────────────────
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// ── Parseo y sanitización ─────────────────────────────────────────────────
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use(sanitize);

// ── Rate limiting ─────────────────────────────────────────────────────────
app.use('/api', apiLimiter);

// ── Health ────────────────────────────────────────────────────────────────
app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Rutas de módulos ──────────────────────────────────────────────────────
app.use('/api/auth',       authLimiter, authRoutes);
app.use('/api/products',   productRoutes);
app.use('/api/orders',     orderRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/users',      userRoutes);

// ── Reports ───────────────────────────────────────────────────────────────
app.get('/api/reports/low-stock',
  auth, guard(['ADMIN']),
  productController.getLowStock.bind(productController),
);

// FIX: nuevo endpoint de resumen de stock para el Dashboard.
// En lugar de paginar y transferir todos los productos al cliente,
// el backend devuelve los KPIs ya calculados.
app.get('/api/reports/stock-summary',
  auth, guard(['ADMIN']),
  productController.getStockSummary.bind(productController),
);

app.get('/api/reports/revenue',
  auth, guard(['ADMIN']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const since = new Date();
      since.setUTCDate(since.getUTCDate() - 30);
      since.setUTCHours(0, 0, 0, 0);

      const orders = await prisma.order.findMany({
        where:   { status: 'DISPATCHED', createdAt: { gte: since } },
        include: { items: { include: { product: { select: { id: true, name: true, sku: true } } } } },
        orderBy: { createdAt: 'asc' },
      });
      res.json({ status: 'success', data: { orders } });
    } catch (err) { next(err); }
  }
);

// ── 404 + Error handler ───────────────────────────────────────────────────
app.use((_req: Request, _res: Response, next: NextFunction) => {
  next(new AppError('Ruta no encontrada.', 404));
});
app.use(errorHandler);

app.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));

export default app;
