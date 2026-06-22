import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../types';
import { userService } from './user.service';
import { CreateUserInput, UpdateUserInput, UserIdParam } from './user.schema';

export class UserController {
  async findAll(_req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const users = await userService.findAll();
      res.json({ status: 'success', data: { users } });
    } catch (err) { next(err); }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = await userService.create(req.body as CreateUserInput);
      res.status(201).json({ status: 'success', message: 'Usuario creado.', data: { user } });
    } catch (err) { next(err); }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as UserIdParam;
      const user = await userService.update(id, req.body as UpdateUserInput, req.user!.userId);
      res.json({ status: 'success', message: 'Usuario actualizado.', data: { user } });
    } catch (err) { next(err); }
  }

  async deactivate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as UserIdParam;
      const user = await userService.setActive(id, false, req.user!.userId);
      res.json({ status: 'success', message: 'Usuario desactivado y pedidos pendientes cancelados.', data: { user } });
    } catch (err) { next(err); }
  }

  async activate(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as UserIdParam;
      const user = await userService.setActive(id, true, req.user!.userId);
      res.json({ status: 'success', message: 'Usuario reactivado.', data: { user } });
    } catch (err) { next(err); }
  }
}

export const userController = new UserController();
