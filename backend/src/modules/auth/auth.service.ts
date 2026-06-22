import bcrypt from 'bcryptjs';
import jwt    from 'jsonwebtoken';
import { prisma }    from '../../config/database';
import { AppError }  from '../../utils/AppError';
import { RegisterInput, LoginInput } from './auth.schema';
import { JwtPayload } from '../../types';

// Tiempo constante para respuestas de login fallido (evita timing attacks)
const FAKE_HASH = '$2a$10$abcdefghijklmnopqrstuuABCDEFGHIJKLMNOPQRSTUVWXYZ012345';

export class AuthService {
  async register(data: RegisterInput) {
    const usuarioExistente = await prisma.user.findUnique({ where: { email: data.email } });

    if (usuarioExistente) {
      throw new AppError('Ya existe un usuario con ese email.', 409);
    }

    const saltRounds = parseInt(process.env.BCRYPT_SALT_ROUNDS ?? '12', 10);
    const hashedPassword = await bcrypt.hash(data.password, saltRounds);

    const user = await prisma.user.create({
      data: { email: data.email, password: hashedPassword, role: 'OPERATOR' },
      select: { id: true, email: true, role: true, createdAt: true },
    });

    // FIX: no devolver token en el registro — obliga a hacer login explícito
    // Esto evita que un registro exitoso suplante un login verificado
    return { user };
  }

  async login(data: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: data.email } });

    // FIX: siempre ejecutar bcrypt.compare aunque el usuario no exista
    // Esto previene timing attacks que permiten enumerar emails válidos
    const passwordValido = await bcrypt.compare(
      data.password,
      user?.password ?? FAKE_HASH,
    );

    if (!user || !passwordValido) {
      // Mensaje genérico — no indicar cuál campo falló
      throw new AppError('Credenciales inválidas.', 401);
    }

    // Bloquear login de usuarios desactivados (después de validar password para no filtrar info)
    if (!user.isActive) {
      throw new AppError('Tu cuenta ha sido desactivada. Contacta con un administrador.', 403);
    }

    const token = this.generarToken({ userId: user.id, email: user.email, role: user.role });
    return { user: { id: user.id, email: user.email, role: user.role }, token };
  }

  private generarToken(payload: Omit<JwtPayload, 'iat' | 'exp'>): string {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
      throw new AppError('JWT_SECRET no configurado.', 500, false);
    }

    return jwt.sign(payload, secret, {
      expiresIn: (process.env.JWT_EXPIRES_IN ?? '8h') as jwt.SignOptions['expiresIn'],
    });
  }
}

export const authService = new AuthService();
