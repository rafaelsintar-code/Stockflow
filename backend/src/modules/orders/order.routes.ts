import { Router } from 'express';
import { orderController } from './order.controller';
import { auth, guard, validate } from '../../middlewares/security';
import {
  createOrderSchema,
  updateOrderStatusSchema,
  orderIdParamSchema,
  orderQuerySchema,
} from './order.schema';

const router = Router();

router.use(auth);

// FIX: GET / — listado paginado (OPERATOR ve los suyos, ADMIN ve todos)
router.get('/',
  validate(orderQuerySchema, 'query'),
  orderController.findAll.bind(orderController),
);

router.post('/',
  validate(createOrderSchema),
  orderController.create.bind(orderController),
);

router.get('/:id',
  validate(orderIdParamSchema, 'params'),
  orderController.findById.bind(orderController),
);

router.patch('/:id/status',
  guard(['ADMIN']),
  validate(orderIdParamSchema, 'params'),
  validate(updateOrderStatusSchema),
  orderController.updateStatus.bind(orderController),
);

export default router;
