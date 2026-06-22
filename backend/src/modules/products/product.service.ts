import { Prisma } from '@prisma/client';
import { prisma }   from '../../config/database';
import { AppError } from '../../utils/AppError';
import { CreateProductInput, UpdateProductInput, ProductQuery } from './product.schema';

const SORT_MAP: Record<string, Prisma.ProductOrderByWithRelationInput> = {
  id_asc:    { id: 'asc'   },
  id_desc:   { id: 'desc'  },
  name_asc:  { name: 'asc' },
  name_desc: { name: 'desc'},
  price_asc: { price: 'asc' },
  price_desc:{ price: 'desc'},
  stock_asc: { stock: 'asc' },
  stock_desc:{ stock: 'desc'},
};

export class ProductService {

  async findAll(query: ProductQuery) {
    const { page, limit, search, categoryId, sort } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
    };

    if (categoryId) where.categoryId = categoryId;

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { sku:  { contains: search, mode: 'insensitive' } },
      ];
    }

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      (sort && SORT_MAP[sort]) ? SORT_MAP[sort] : { id: 'asc' };

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: { category: { select: { id: true, name: true } } },
      }),
      prisma.product.count({ where }),
    ]);

    return { products, pagination: { total, page, limit, pages: Math.ceil(total / limit) } };
  }

  async create(data: CreateProductInput) {
    const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
    if (!category) throw new AppError('La categoría especificada no existe.', 404);

    const skuExists = await prisma.product.findFirst({
      where: { sku: data.sku.toUpperCase(), deletedAt: null },
    });
    if (skuExists) throw new AppError(`Ya existe un producto activo con el SKU "${data.sku}".`, 409);

    return prisma.product.create({
      data: { ...data, sku: data.sku.toUpperCase() },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async update(id: number, data: UpdateProductInput) {
    const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError('Producto no encontrado.', 404);

    if (data.categoryId !== undefined) {
      const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!category) throw new AppError('La categoría especificada no existe.', 404);
    }

    if (data.sku && data.sku.toUpperCase() !== existing.sku) {
      const skuExists = await prisma.product.findFirst({
        where: { sku: data.sku.toUpperCase(), deletedAt: null, NOT: { id } },
      });
      if (skuExists) throw new AppError(`Ya existe un producto activo con el SKU "${data.sku}".`, 409);
    }

    return prisma.product.update({
      where:   { id },
      data:    { ...data, ...(data.sku ? { sku: data.sku.toUpperCase() } : {}) },
      include: { category: { select: { id: true, name: true } } },
    });
  }

  async delete(id: number) {
    const existing = await prisma.product.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new AppError('Producto no encontrado.', 404);

    const pendingOrderItem = await prisma.orderItem.findFirst({
      where: { productId: id, order: { status: 'PENDING' } },
    });
    if (pendingOrderItem) {
      throw new AppError(
        'No se puede eliminar un producto con pedidos pendientes activos. Cancela los pedidos primero.',
        409,
      );
    }

    return prisma.product.update({
      where: { id },
      data:  { deletedAt: new Date() },
    });
  }

  async getLowStock() {
    const products = await prisma.$queryRaw<any[]>`
      SELECT
        p.id, p.name, p.sku, p.stock, p."minStock", p.price::float8 AS price,
        p."categoryId", p."createdAt", p."updatedAt",
        json_build_object('id', c.id, 'name', c.name) AS category
      FROM "products" p
      LEFT JOIN "categories" c ON c.id = p."categoryId"
      WHERE p."deletedAt" IS NULL
        AND p.stock <= p."minStock"
      ORDER BY p.stock ASC
    `;

    return { products, total: products.length };
  }

  // Endpoint de agregación para el dashboard — evita transferir todos los
  // productos al cliente para calcular métricas simples.
  async getStockSummary() {
    const [totalCount, categorySummary, lowStockCount, topByStock, topByValue] =
      await Promise.all([
        prisma.product.count({ where: { deletedAt: null } }),

        prisma.product.groupBy({
          by: ['categoryId'],
          where: { deletedAt: null },
          _count: { id: true },
        }),

        // Contar productos cuyo stock es <= minStock usando raw SQL
        // (Prisma ORM no soporta comparaciones entre columnas en where)
        prisma.$queryRaw<[{ count: bigint }]>`
          SELECT COUNT(*)::bigint AS count
          FROM "products"
          WHERE "deletedAt" IS NULL
            AND stock <= "minStock"
        `.then(r => Number(r[0].count)),

        prisma.product.findMany({
          where:   { deletedAt: null },
          orderBy: { stock: 'desc' },
          take:    8,
          select:  { id: true, name: true, sku: true, stock: true, minStock: true, price: true, category: { select: { id: true, name: true } } },
        }),

        prisma.product.findMany({
          where:   { deletedAt: null },
          select:  { id: true, name: true, price: true, stock: true },
        }),
      ]);

    const inStockCount = await prisma.product.count({
      where: { deletedAt: null, stock: { gt: 0 } },
    });

    const categories = await prisma.category.findMany({ select: { id: true, name: true } });
    const catMap = new Map(categories.map(c => [c.id, c.name]));

    const catSummary = categorySummary.map(r => ({
      categoryId:   r.categoryId,
      categoryName: catMap.get(r.categoryId) ?? 'Sin categoría',
      count:        r._count.id,
    }));

    const byValue = topByValue
      .map(p => ({ ...p, val: Number(p.price) * p.stock }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 8);

    return {
      totalCount,
      inStockCount,
      inStockPct: totalCount ? Math.round((inStockCount / totalCount) * 100) : 0,
      catSummary,
      topByStock,
      topByValue: byValue,
    };
  }
}

export const productService = new ProductService();
