import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'El nombre de la categoría es requerido.' })
    .min(2,  'El nombre debe tener al menos 2 caracteres.')
    .max(80, 'El nombre no puede superar los 80 caracteres.')
    .trim(),
});

export const updateCategorySchema = createCategorySchema;

export const categoryIdParamSchema = z.object({
  id: z.coerce
    .number({ invalid_type_error: 'El ID debe ser un número.' })
    .int('El ID debe ser un número entero.')
    .positive('El ID debe ser positivo.'),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type CategoryIdParam     = z.infer<typeof categoryIdParamSchema>;
