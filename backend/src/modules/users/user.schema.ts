import { z } from 'zod';

const passwordField = z
  .string()
  .min(8,   'La contraseña debe tener al menos 8 caracteres.')
  .max(72,  'La contraseña no puede superar los 72 caracteres.')
  .regex(/[A-Z]/, 'La contraseña debe contener al menos una mayúscula.')
  .regex(/[0-9]/, 'La contraseña debe contener al menos un número.');

export const createUserSchema = z.object({
  email: z
    .string({ required_error: 'El email es requerido.' })
    .email('Debe ser un email válido.')
    .max(254)
    .toLowerCase()
    .trim(),
  password: passwordField,
  role: z.enum(['ADMIN', 'OPERATOR'], {
    required_error:    'El rol es requerido.',
    invalid_type_error: "El rol debe ser 'ADMIN' u 'OPERATOR'.",
  }),
});

export const updateUserSchema = z.object({
  email:    z.string().email('Debe ser un email válido.').max(254).toLowerCase().trim().optional(),
  role:     z.enum(['ADMIN', 'OPERATOR']).optional(),
  password: passwordField.optional(),
// FIX: rechazar body vacío — debe enviarse al menos un campo a actualizar
}).refine(
  (d) => d.email !== undefined || d.role !== undefined || d.password !== undefined,
  { message: 'Debes proporcionar al menos un campo a actualizar (email, role o password).' },
);

export const userIdParamSchema = z.object({
  id: z.string().uuid('El ID de usuario debe ser un UUID válido.'),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserIdParam     = z.infer<typeof userIdParamSchema>;
