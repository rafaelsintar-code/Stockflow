import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../types';
import { categoryService } from './category.service';
import { CreateCategoryInput, UpdateCategoryInput, CategoryIdParam } from './category.schema';

export class CategoryController {
  async findAll(_req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const categorias = await categoryService.findAll();
      res.status(200).json({ status: 'success', data: { categories: categorias } });
    } catch (err) { next(err); }
  }

  async create(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body as CreateCategoryInput;
      const categoria = await categoryService.create(data);
      res.status(201).json({ status: 'success', message: 'Categoría creada.', data: { category: categoria } });
    } catch (err) { next(err); }
  }

  async update(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as CategoryIdParam;
      const data = req.body as UpdateCategoryInput;
      const categoria = await categoryService.update(id, data);
      res.status(200).json({ status: 'success', message: 'Categoría actualizada.', data: { category: categoria } });
    } catch (err) { next(err); }
  }

  async delete(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params as unknown as CategoryIdParam;
      const resultado = await categoryService.delete(id);
      res.status(200).json({ status: 'success', data: resultado });
    } catch (err) { next(err); }
  }
}

export const categoryController = new CategoryController();
