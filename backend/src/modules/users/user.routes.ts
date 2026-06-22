import { Router } from 'express';
import { userController } from './user.controller';
import { auth, guard, validate } from '../../middlewares/security';
import { createUserSchema, updateUserSchema, userIdParamSchema } from './user.schema';

const router = Router();

// Todas las rutas de usuarios son exclusivas de ADMIN
router.use(auth, guard(['ADMIN']));

router.get('/',                userController.findAll.bind(userController));
router.post('/',               validate(createUserSchema),                                              userController.create.bind(userController));
router.put('/:id',             validate(userIdParamSchema, 'params'), validate(updateUserSchema),       userController.update.bind(userController));
router.patch('/:id/deactivate', validate(userIdParamSchema, 'params'),                                 userController.deactivate.bind(userController));
router.patch('/:id/activate',   validate(userIdParamSchema, 'params'),                                 userController.activate.bind(userController));

export default router;
