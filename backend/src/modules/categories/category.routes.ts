import { Router } from 'express';
import { categoryController } from './category.controller';
import { auth, guard, validate } from '../../middlewares/security';
import { createCategorySchema, updateCategorySchema, categoryIdParamSchema } from './category.schema';

const router = Router();

router.use(auth);

router.get('/',       categoryController.findAll.bind(categoryController));
router.post('/',      guard(['ADMIN']), validate(createCategorySchema),                                              categoryController.create.bind(categoryController));
router.put('/:id',    guard(['ADMIN']), validate(categoryIdParamSchema, 'params'), validate(updateCategorySchema),   categoryController.update.bind(categoryController));
router.delete('/:id', guard(['ADMIN']), validate(categoryIdParamSchema, 'params'),                                   categoryController.delete.bind(categoryController));

export default router;
