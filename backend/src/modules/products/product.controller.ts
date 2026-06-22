import { Request, Response, NextFunction } from 'express';
import { productService } from './product.service';
import { CreateProductInput, UpdateProductInput, ProductIdParam, ProductQuery } from './product.schema';

export class ProductController {

  async findAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query  = req.query as unknown as ProductQuery;
      const result = await productService.findAll(query);
      res.status(200).json({ status: 'success', data: result });
    } catch (err) { next(err); }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data    = req.body as CreateProductInput;
      const product = await productService.create(data);
      res.status(201).json({ status: 'success', message: 'Producto creado.', data: { product } });
    } catch (err) { next(err); }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as ProductIdParam;
      const data   = req.body as UpdateProductInput;
      const product = await productService.update(id, data);
      res.status(200).json({ status: 'success', message: 'Producto actualizado.', data: { product } });
    } catch (err) { next(err); }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as ProductIdParam;
      await productService.delete(id);
      res.status(200).json({ status: 'success', message: 'Producto eliminado.' });
    } catch (err) { next(err); }
  }

  async getLowStock(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await productService.getLowStock();
      res.status(200).json({ status: 'success', data: result });
    } catch (err) { next(err); }
  }

  // FIX: nuevo endpoint de agregación para el Dashboard.
  // Devuelve solo los datos ya calculados, evitando transferir
  // cientos de productos al cliente solo para hacer sumas en JS.
  async getStockSummary(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await productService.getStockSummary();
      res.status(200).json({ status: 'success', data: result });
    } catch (err) { next(err); }
  }
}

export const productController = new ProductController();
