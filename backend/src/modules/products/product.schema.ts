import { z } from 'zod';

// FIX: validación cruzada minStock <= stock en el schema base
// Esto previene que se guarden productos con alerta de bajo stock desde el momento de creación.
const productBaseSchema = z.object({
  name: z
    .string({ required_error: 'El nombre del producto es requerido.' })
    .min(2,   'El nombre debe tener al menos 2 caracteres.')
    .max(150, 'El nombre no puede superar los 150 caracteres.')
    .trim(),
  sku: z
    .string({ required_error: 'El SKU es requerido.' })
    .min(3,   'El SKU debe tener al menos 3 caracteres.')
    .max(50,  'El SKU no puede superar los 50 caracteres.')
    .regex(/^[A-Z0-9\-_]+$/i, 'El SKU solo puede contener letras, números, guiones y guiones bajos.')
    .trim()
    .toUpperCase(),
  stock: z
    .number({ required_error: 'El stock es requerido.' })
    .int('El stock debe ser un número entero.')
    .min(0,       'El stock no puede ser negativo.')
    .max(999_999, 'El stock no puede superar 999.999 unidades.'),
  minStock: z
    .number({ required_error: 'El stock mínimo es requerido.' })
    .int('El stock mínimo debe ser un número entero.')
    .min(0,       'El stock mínimo no puede ser negativo.')
    .max(999_999, 'El stock mínimo no puede superar 999.999 unidades.'),
  price: z
    .number({ required_error: 'El precio es requerido.' })
    .positive('El precio debe ser un valor positivo.')
    .max(9_999_999, 'El precio no puede superar 9.999.999.')
    .multipleOf(0.01, 'El precio debe tener como máximo 2 decimales.'),
  categoryId: z
    .number({ required_error: 'El ID de categoría es requerido.' })
    .int('El ID de categoría debe ser un número entero.')
    .positive('El ID de categoría debe ser positivo.'),
});

export const createProductSchema = productBaseSchema.refine(
  (d) => d.minStock <= d.stock,
  {
    message: 'El stock mínimo no puede ser mayor al stock actual.',
    path: ['minStock'],
  },
);

// Para actualización parcial: solo validar la relación si ambos campos están presentes
export const updateProductSchema = productBaseSchema
  .partial()
  .refine(
    (d) => {
      if (d.minStock !== undefined && d.stock !== undefined) {
        return d.minStock <= d.stock;
      }
      return true;
    },
    {
      message: 'El stock mínimo no puede ser mayor al stock actual.',
      path: ['minStock'],
    },
  );

export const productIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'El ID debe ser un número.' })
    .int('El ID debe ser un número entero.')
    .positive('El ID debe ser positivo.'),
});

const VALID_SORTS = [
  'id_asc','id_desc','name_asc','name_desc',
  'price_asc','price_desc','stock_asc','stock_desc',
] as const;

export const productQuerySchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  search:     z.string().max(100, 'El término de búsqueda es demasiado largo.').optional(),
  page:       z.coerce.number().int().positive().default(1),
  limit:      z.coerce.number().int().min(1).max(100).default(20),
  sort:       z.enum(VALID_SORTS).optional(),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductIdParam     = z.infer<typeof productIdParamSchema>;
export type ProductQuery       = z.infer<typeof productQuerySchema>;
