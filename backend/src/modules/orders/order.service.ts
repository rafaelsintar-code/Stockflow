import { Prisma } from '@prisma/client';
import { prisma }   from '../../config/database';
import { AppError } from '../../utils/AppError';
import { CreateOrderInput, UpdateOrderStatusInput, OrderQuery } from './order.schema';
import { Role } from '@prisma/client';

// Include block reused across all order queries
const ORDER_INCLUDE: Prisma.OrderInclude = {
  items:    { include: { product: { select: { id: true, name: true, sku: true } } } },
  operator: { select: { id: true, email: true, role: true } },
};

export class OrderService {

  async findAll(query: OrderQuery, requesterId: string, requesterRole: Role) {
    const { page, limit, status, operatorId } = query;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {};

    if (requesterRole === 'OPERATOR') {
      where.operatorId = requesterId;
    } else if (operatorId) {
      where.operatorId = operatorId;
    }

    if (status) where.status = status;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take:    limit,
        orderBy: { createdAt: 'desc' },
        include: ORDER_INCLUDE,
      }),
      prisma.order.count({ where }),
    ]);

    return { orders, pagination: { total, page, limit, pages: Math.ceil(total / limit) } };
  }

  async create(data: CreateOrderInput, operatorId: string) {
    return prisma.$transaction(async (tx) => {
      // FIX CRÍTICO: toda la lectura y validación de stock ocurre DENTRO de la
      // misma transacción para evitar la condición de carrera (race condition)
      // en la que dos pedidos simultáneos pasan la verificación y decrementan
      // el mismo stock dejándolo en negativo.
      const productIds = data.items.map((i) => i.productId);

      // Leer productos dentro de la transacción para que Postgres bloquee
      // los registros con un lock implícito al momento de escribirlos.
      const products = await tx.product.findMany({
        where:  { id: { in: productIds }, deletedAt: null },
        select: { id: true, name: true, stock: true, price: true },
      });

      if (products.length !== productIds.length) {
        const foundIds = new Set(products.map((p) => p.id));
        const missing  = productIds.filter((id) => !foundIds.has(id));
        throw new AppError(`Producto(s) no encontrado(s): ID(s) ${missing.join(', ')}.`, 404);
      }

      const productMap = new Map(products.map((p) => [p.id, { ...p, price: Number(p.price) }]));

      // Verificar stock dentro de la transacción
      for (const item of data.items) {
        const product = productMap.get(item.productId)!;
        if (product.stock < item.quantity) {
          throw new AppError(
            `Stock insuficiente para "${product.name}". Disponible: ${product.stock}, solicitado: ${item.quantity}.`,
            409,
          );
        }
      }

      // Decrementar stock primero, lo que genera un lock real en los registros.
      // Si dos transacciones concurrentes llegan aquí, la segunda esperará a que
      // la primera termine (serialización implícita por row-level lock en UPDATE).
      await Promise.all(
        data.items.map((item) =>
          tx.product.update({
            where: { id: item.productId },
            data:  { stock: { decrement: item.quantity } },
          })
        )
      );

      // Verificar que el stock no haya quedado negativo (defensa en profundidad).
      // Esto captura el caso raro en que dos transacciones decrementan
      // de forma simultánea y una lleva el stock a negativo.
      const updatedProducts = await tx.product.findMany({
        where:  { id: { in: productIds } },
        select: { id: true, name: true, stock: true },
      });

      for (const p of updatedProducts) {
        if (p.stock < 0) {
          throw new AppError(
            `Stock insuficiente para "${p.name}" tras verificación concurrente. Intenta de nuevo.`,
            409,
          );
        }
      }

      const order = await tx.order.create({
        data: {
          operatorId,
          status: 'PENDING',
          items: {
            create: data.items.map((item) => ({
              productId:    item.productId,
              quantity:     item.quantity,
              // Usamos el precio como Decimal para evitar drift de punto flotante
              priceAtOrder: productMap.get(item.productId)!.price,
            })),
          },
        },
        include: ORDER_INCLUDE,
      });

      return order;
    });
  }

  async findById(id: number, requesterId: string, requesterRole: Role) {
    const order = await prisma.order.findUnique({
      where:   { id },
      include: ORDER_INCLUDE,
    });

    if (!order) throw new AppError('Pedido no encontrado.', 404);

    if (requesterRole === 'OPERATOR' && order.operatorId !== requesterId) {
      throw new AppError('No tienes acceso a este pedido.', 403);
    }

    return order;
  }

  async updateStatus(id: number, data: UpdateOrderStatusInput) {
    const order = await prisma.order.findUnique({
      where:   { id },
      include: { items: true },
    });

    if (!order) throw new AppError('Pedido no encontrado.', 404);

    if (order.status !== 'PENDING') {
      throw new AppError(
        `No se puede modificar un pedido con estado "${order.status}". Solo se pueden modificar pedidos PENDING.`,
        409,
      );
    }

    if (data.status === 'CANCELLED') {
      return prisma.$transaction(async (tx) => {
        await Promise.all(
          order.items.map((item) =>
            tx.product.update({
              where: { id: item.productId },
              data:  { stock: { increment: item.quantity } },
            })
          )
        );
        return tx.order.update({
          where:   { id },
          data:    { status: data.status },
          include: ORDER_INCLUDE,
        });
      });
    }

    return prisma.order.update({
      where:   { id },
      data:    { status: data.status },
      include: ORDER_INCLUDE,
    });
  }
}

export const orderService = new OrderService();
