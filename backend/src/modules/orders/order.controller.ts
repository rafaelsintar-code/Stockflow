import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../types';
import { orderService } from './order.service';
import { CreateOrderInput, UpdateOrderStatusInput, OrderIdParam, OrderQuery } from './order.schema';

export class OrderController {

  // FIX: nuevo endpoint de listado
  async findAll(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const query      = req.query as unknown as OrderQuery;
      const resultado  = await orderService.findAll(query, req.user!.userId, req.user!.role);
      res.status(200).json({ status: 'success', data: resultado });
    } catch (err) { next(err); }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data       = req.body as CreateOrderInput;
      const operatorId = req.user!.userId;
      const order = await orderService.create(data, operatorId);
      res.status(201).json({ status: 'success', message: 'Pedido creado, stock descontado.', data: { order } });
    } catch (err) { next(err); }
  }

  async findById(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as OrderIdParam;
      // FIX: pasar identidad del solicitante para verificar acceso
      const order = await orderService.findById(id, req.user!.userId, req.user!.role);
      res.status(200).json({ status: 'success', data: { order } });
    } catch (err) { next(err); }
  }

  async updateStatus(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as OrderIdParam;
      const data   = req.body as UpdateOrderStatusInput;
      const order  = await orderService.updateStatus(id, data);

      const mensaje = data.status === 'CANCELLED'
        ? 'Pedido cancelado y stock restaurado.'
        : 'Pedido despachado correctamente.';

      res.status(200).json({ status: 'success', message: mensaje, data: { order } });
    } catch (err) { next(err); }
  }
}

export const orderController = new OrderController();
