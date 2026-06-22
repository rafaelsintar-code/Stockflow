import { Router } from 'express';
import { authController } from './auth.controller';
import { auth, guard, validate } from '../../middlewares/security';
import { registerSchema, loginSchema } from './auth.schema';

const router = Router();

// FIX CRÍTICO: /register protegido con auth + guard(['ADMIN']).
// Solo un administrador autenticado puede crear nuevas cuentas.
// El registro público irrestricto permitía que cualquier persona anónima
// creara cuentas de OPERATOR con acceso a datos sensibles de inventario.
router.post(
  '/register',
  auth,
  guard(['ADMIN']),
  validate(registerSchema),
  authController.register.bind(authController),
);

router.post('/login', validate(loginSchema), authController.login.bind(authController));

export default router;
