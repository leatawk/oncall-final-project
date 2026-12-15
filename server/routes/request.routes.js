import { Router } from 'express';
import * as c from '../controllers/request.controller.js';
import * as bookings from '../controllers/booking.controller.js';
import { acceptParamsValidator } from '../validators/booking.validator.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { createRequestValidator } from '../validators/request.validator.js';
import { idParamValidator } from '../validators/location.validator.js';

const router = Router();
router.use(requireAuth, requireRole('customer'));
router.post('/', validate(createRequestValidator), c.create);
router.get('/', c.listMine);
router.get('/:id', validate(idParamValidator, 'params'), c.getOne);
router.post('/:id/quotations/:quotationId/accept', validate(acceptParamsValidator, 'params'), bookings.acceptQuotation);
export default router;
