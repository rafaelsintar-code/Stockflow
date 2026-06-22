import { z } from 'zod';

export const registerSchema = z.object({
  email: z
    .string({ required_error: 'El email es requerido.' })
    .email('Debe ser un email válido.')
    .max(254, 'El email es demasiado largo.')       // RFC 5321
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'La contraseña es requerida.' })
    .min(8,   'La contraseña debe tener al menos 8 caracteres.')
    .max(72,  'La contraseña no puede superar los 72 caracteres.')  // límite bcrypt
    .regex(/[A-Z]/, 'La contraseña debe contener al menos una letra mayúscula.')
    .regex(/[0-9]/, 'La contraseña debe contener al menos un número.'),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'El email es requerido.' })
    .email('Debe ser un email válido.')
    .max(254)
    .toLowerCase()
    .trim(),
  password: z
    .string({ required_error: 'La contraseña es requerida.' })
    .min(1, 'La contraseña no puede estar vacía.')
    .max(72, 'Contraseña demasiado larga.'),        // evita bcrypt DoS con strings enormes
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput    = z.infer<typeof loginSchema>;
