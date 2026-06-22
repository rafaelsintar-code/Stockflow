# StockFlow — Versión corregida

> **Sistema de gestión logística y despacho** — Aplicación web full-stack con backend Express/Prisma/PostgreSQL y frontend React/Vite.

## Estructura del proyecto

```
StockFlow/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          ← Decimal(10,2) en precios
│   │   ├── seed.ts
│   │   └── migrations/
│   │       └── 20260620_fix_decimal_prices_softdelete_orders_index/
│   │           └── migration.sql  ← ALTER TABLE + índices
│   └── src/
│       ├── app.ts                 ← Nuevo endpoint /reports/stock-summary
│       ├── config/database.ts
│       ├── middlewares/
│       │   ├── security.ts
│       │   └── errorHandler.ts
│       ├── types/index.ts
│       ├── utils/AppError.ts
│       └── modules/
│           ├── auth/
│           │   ├── auth.routes.ts     ← /register protegido con ADMIN guard
│           │   ├── auth.controller.ts
│           │   ├── auth.service.ts
│           │   └── auth.schema.ts
│           ├── orders/
│           │   ├── order.service.ts   ← Stock validado dentro de transacción
│           │   ├── order.controller.ts
│           │   ├── order.routes.ts
│           │   └── order.schema.ts
│           ├── products/
│           │   ├── product.service.ts    ← Endpoint stock-summary agregado
│           │   ├── product.controller.ts ← Nuevo método getStockSummary
│           │   ├── product.routes.ts
│           │   └── product.schema.ts     ← Validación minStock ≤ stock
│           ├── categories/
│           │   └── category.service.ts   ← Count solo productos activos
│           └── users/
│               └── (sin cambios)
└── frontend/
    └── src/
        ├── api.js               ← getStockSummary + extractStockSummary
        ├── AuthContext.jsx
        ├── App.jsx
        ├── pages/
        │   ├── Dashboard.jsx    ← Usa /reports/stock-summary
        │   ├── Login.jsx        ← Cooldown en localStorage
        │   ├── Orders.jsx       ← DispatchConfirmModal + sort corregido
        │   ├── Products.jsx     ← Validación minStock/stock inline
        │   ├── Categories.jsx
        │   └── Users.jsx        ← Error inline en ToggleModal
        └── components/
            ├── Layout.jsx
            └── RevenueChart.jsx
```

---

## Instalación y ejecución

### Requisitos
- Node.js ≥ 18
- PostgreSQL ≥ 14

### Backend

```bash
cd backend
cp .env.example .env
# Edita .env con tu DATABASE_URL y JWT_SECRET

npm install

# Opción A — primera vez (crea tablas + seed)
npm run setup

# Opción B — si ya tienes la BD y quieres aplicar solo la migración de corrección
npx prisma migrate deploy
npx prisma generate

npm run dev      # desarrollo
npm start        # producción (requiere npm run build primero)
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

La app queda disponible en `http://localhost:5173` (Vite) y la API en `http://localhost:3000`.

### Credenciales de prueba (seed)

| Rol      | Email                       | Contraseña      |
|----------|-----------------------------|-----------------|
| Admin    | admin@stockflow.com         | Admin1234!      |
| Operador | operator@stockflow.com      | Operator1234!   |

---

## Variables de entorno (backend)

```env
DATABASE_URL="postgresql://usuario:password@localhost:5432/stockflow"
JWT_SECRET="cambia_esto_por_un_secreto_seguro"
PORT=3000                    # opcional, default 3000
FRONTEND_URL="http://localhost:5173"  # CORS origin
```
