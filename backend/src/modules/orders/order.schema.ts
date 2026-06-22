import { z } from 'zod';

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z
          .number({ required_error: 'El ID del producto es requerido.' })
          .int('El ID del producto debe ser un entero.')
          .positive('El ID del producto debe ser positivo.'),
        quantity: z
          .number({ required_error: 'La cantidad es requerida.' })
          .int('La cantidad debe ser un entero.')
          .min(1,   'La cantidad mínima es 1.')
          .max(9_999, 'La cantidad máxima por línea es 9.999.'),
      })
    )
    .min(1,  'El pedido debe contener al menos un producto.')
    .max(50, 'Un pedido no puede tener más de 50 líneas de producto.')
    .refine(
      (items) => {
        const ids = items.map((i) => i.productId);
        return new Set(ids).size === ids.length;
      },
      { message: 'No se pueden repetir productos en el mismo pedido.' }
    ),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['DISPATCHED', 'CANCELLED'], {
    required_error:    'El estado es requerido.',
    invalid_type_error: "El estado debe ser 'DISPATCHED' o 'CANCELLED'.",
  }),
});

export const orderIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'El ID debe ser un número.' })
    .int('El ID debe ser un número entero.')
    .positive('El ID debe ser positivo.'),
});

// FIX: schema para el listado paginado de pedidos
export const orderQuerySchema = z.object({
  page:       z.coerce.number().int().positive().default(1),
  limit:      z.coerce.number().int().min(1).max(100).default(20),
  status:     z.enum(['PENDING', 'DISPATCHED', 'CANCELLED']).optional(),
  operatorId: z.string().uuid().optional(),
});

export type CreateOrderInput       = z.infer<typeof createOrderSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
export type OrderIdParam           = z.infer<typeof orderIdParamSchema>;
export type OrderQuery             = z.infer<typeof orderQuerySchema>;
