import { Request, Response, NextFunction } from 'express';
import { authService } from './auth.service';
import { RegisterInput, LoginInput } from './auth.schema';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body as RegisterInput;
      const resultado = await authService.register(data);
      res.status(201).json({ status: 'success', message: 'Usuario registrado.', data: resultado });
    } catch (err) {
      next(err);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body as LoginInput;
      const resultado = await authService.login(data);
      res.status(200).json({ status: 'success', message: 'Inicio de sesión exitoso.', data: resultado });
    } catch (err) {
      next(err);
    }
  }
}

export const authController = new AuthController();
