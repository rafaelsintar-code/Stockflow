import bcrypt from 'bcryptjs';
import { prisma }    from '../../config/database';
import { AppError }  from '../../utils/AppError';
import { CreateUserInput, UpdateUserInput } from './user.schema';

// Campos que siempre se excluyen al devolver un usuario
const SAFE_SELECT = {
  id: true, email: true, role: true,
  isActive: true, createdAt: true, updatedAt: true,
} as const;

export class UserService {

  async findAll() {
    return prisma.user.findMany({
      select:  SAFE_SELECT,
      orderBy: { createdAt: 'asc' },
    });
  }

  async findById(id: string) {
    const user = await prisma.user.findUnique({ where: { id }, select: SAFE_SELECT });
    if (!user) throw new AppError('Usuario no encontrado.', 404);
    return user;
  }

  async create(data: CreateUserInput) {
    // Verificar duplicado de email
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw new AppError('Ya existe un usuario con ese email.', 409);

    const saltRounds  = parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '12', 10);
    const hashedPwd   = await bcrypt.hash(data.password, saltRounds);

    return prisma.user.create({
      data:   { email: data.email, password: hashedPwd, role: data.role, isActive: true },
      select: SAFE_SELECT,
    });
  }

  async update(id: string, data: UpdateUserInput, requesterId: string) {
    const user = await prisma.user.findUnique({ where: { id }, select: SAFE_SELECT });
    if (!user) throw new AppError('Usuario no encontrado.', 404);

    // Verificar colisión de email con otro usuario
    if (data.email && data.email !== user.email) {
      const collision = await prisma.user.findUnique({ where: { email: data.email } });
      if (collision) throw new AppError('Ya existe un usuario con ese email.', 409);
    }

    // Un admin no puede quitarse su propio rol de ADMIN (quedaría sin acceso)
    if (id === requesterId && data.role && data.role !== 'ADMIN') {
      throw new AppError('No puedes cambiar tu propio rol de administrador.', 403);
    }

    const updateData: any = {};
    if (data.email)    updateData.email = data.email;
    if (data.role)     updateData.role  = data.role;
    if (data.password) {
      const saltRounds    = parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '12', 10);
      updateData.password = await bcrypt.hash(data.password, saltRounds);
    }

    return prisma.user.update({ where: { id }, data: updateData, select: SAFE_SELECT });
  }

  async setActive(id: string, isActive: boolean, requesterId: string) {
    const user = await prisma.user.findUnique({ where: { id }, select: SAFE_SELECT });
    if (!user) throw new AppError('Usuario no encontrado.', 404);

    // Un admin no puede desactivarse a sí mismo
    if (id === requesterId && !isActive) {
      throw new AppError('No puedes desactivar tu propia cuenta.', 403);
    }

    // No reactivar si ya está activo, y viceversa
    if (user.isActive === isActive) {
      const estado = isActive ? 'activo' : 'inactivo';
      throw new AppError(`El usuario ya está ${estado}.`, 409);
    }

    // Si se desactiva, cancelar sus pedidos PENDING para no dejar stock bloqueado
    if (!isActive) {
      await prisma.$transaction(async (tx) => {
        const pendingOrders = await tx.order.findMany({
          where:   { operatorId: id, status: 'PENDING' },
          include: { items: true },
        });

        for (const order of pendingOrders) {
          // Restaurar stock de cada item
          await Promise.all(
            order.items.map((item) =>
              tx.product.update({
                where: { id: item.productId },
                data:  { stock: { increment: item.quantity } },
              })
            )
          );
          await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED' } });
        }

        await tx.user.update({ where: { id }, data: { isActive } });
      });
    } else {
      await prisma.user.update({ where: { id }, data: { isActive } });
    }

    return prisma.user.findUnique({ where: { id }, select: SAFE_SELECT });
  }
}

export const userService = new UserService();
