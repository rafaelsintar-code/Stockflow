import { Request, Response, NextFunction } from 'express';
import { Prisma } from '@prisma/client';
import { AppError } from '../utils/AppError';

export const errorHandler = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      status: 'error',
      statusCode: err.statusCode,
      message: err.message,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    handlePrismaError(err, res);
    return;
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({
      status: 'error',
      statusCode: 400,
      message: 'Error de validación en la base de datos.',
    });
    return;
  }

  console.error('Error inesperado:', err);
  res.status(500).json({
    status: 'error',
    statusCode: 500,
    message: process.env.NODE_ENV === 'production' ? 'Error interno del servidor.' : err.message,
  });
};

function handlePrismaError(err: Prisma.PrismaClientKnownRequestError, res: Response): void {
  switch (err.code) {
    case 'P2002': {
      const campos = (err.meta?.target as string[])?.join(', ') ?? 'campo desconocido';
      res.status(409).json({ status: 'error', statusCode: 409, message: `Ya existe un registro con ese valor en: ${campos}.` });
      break;
    }
    case 'P2025':
      res.status(404).json({ status: 'error', statusCode: 404, message: 'Registro no encontrado.' });
      break;
    case 'P2003':
      res.status(400).json({ status: 'error', statusCode: 400, message: 'El recurso relacionado no existe.' });
      break;
    default:
      res.status(500).json({ status: 'error', statusCode: 500, message: `Error de base de datos (código: ${err.code}).` });
  }
}
