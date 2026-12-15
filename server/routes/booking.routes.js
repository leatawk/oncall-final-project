// A booking, from either side: mark the job completed, cancel it, or (customer) review it.
import { Router } from 'express';
import * as c from '../controllers/booking.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamValidator } from '../validators/location.validator.js';
import { cancelValidator, reviewValidator } from '../validators/booking.validator.js';

const router = Router();
router.use(requireAuth, requireRole('customer', 'provider'));
router.post('/:id/complete', validate(idParamValidator, 'params'), c.complete);
router.post('/:id/cancel', validate(idParamValidator, 'params'), validate(cancelValidator), c.cancel);
router.post('/:id/review', requireRole('customer'), validate(idParamValidator, 'params'), validate(reviewValidator), c.review);
export default router;
