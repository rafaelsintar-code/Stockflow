import { Router } from 'express';
import { productController } from './product.controller';
import { auth, guard, validate } from '../../middlewares/security';
import {
  createProductSchema,
  updateProductSchema,
  productIdParamSchema,
  productQuerySchema,
} from './product.schema';

const router = Router();

router.use(auth);

router.get('/',    validate(productQuerySchema, 'query'), productController.findAll.bind(productController));
router.post('/',   guard(['ADMIN']), validate(createProductSchema),                        productController.create.bind(productController));
router.put('/:id', guard(['ADMIN']), validate(productIdParamSchema, 'params'), validate(updateProductSchema), productController.update.bind(productController));
router.delete('/:id', guard(['ADMIN']), validate(productIdParamSchema, 'params'),          productController.delete.bind(productController));

export default router;
