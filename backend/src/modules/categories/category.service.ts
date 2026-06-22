import { prisma }   from '../../config/database';
import { AppError } from '../../utils/AppError';
import { CreateCategoryInput, UpdateCategoryInput } from './category.schema';

export class CategoryService {

  async findAll() {
    return prisma.category.findMany({
      orderBy: { id: 'asc' },
    });
  }

  async create(data: CreateCategoryInput) {
    const existing = await prisma.category.findFirst({
      where: { name: { equals: data.name, mode: 'insensitive' } },
    });
    if (existing) throw new AppError('Ya existe una categoría con ese nombre.', 409);

    return prisma.category.create({ data });
  }

  async update(id: number, data: UpdateCategoryInput) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) throw new AppError('Categoría no encontrada.', 404);

    if (data.name) {
      const collision = await prisma.category.findFirst({
        where: { name: { equals: data.name, mode: 'insensitive' }, NOT: { id } },
      });
      if (collision) throw new AppError('Ya existe otra categoría con ese nombre.', 409);
    }

    return prisma.category.update({ where: { id }, data });
  }

  async delete(id: number) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) throw new AppError('Categoría no encontrada.', 404);

    // FIX: filtrar solo productos activos (deletedAt: null).
    // Antes se contaban también productos con soft-delete, lo que impedía
    // eliminar la categoría aunque todos sus productos activos ya hubiesen
    // sido eliminados lógicamente.
    const productCount = await prisma.product.count({
      where: { categoryId: id, deletedAt: null },
    });
    if (productCount > 0) {
      throw new AppError(
        `No se puede eliminar la categoría "${existing.name}" porque tiene ${productCount} producto(s) activo(s) asociado(s). Reasigna o elimina los productos primero.`,
        409,
      );
    }

    return prisma.category.delete({ where: { id } });
  }
}

export const categoryService = new CategoryService();
