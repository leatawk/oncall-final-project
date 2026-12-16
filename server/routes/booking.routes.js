// A booking, from either side: mark the job completed, cancel it, or (customer) review it.
import { Router } from 'express';
import * as c from '../controllers/booking.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamDto } from '../dto/location.request.dto.js';
import { cancelDto, reviewDto } from '../dto/booking.request.dto.js';

const router = Router();
router.use(requireAuth, requireRole('customer', 'provider'));
router.post('/:id/complete', validate(idParamDto, 'params'), c.complete);
router.post('/:id/cancel', validate(idParamDto, 'params'), validate(cancelDto), c.cancel);
router.post('/:id/review', requireRole('customer'), validate(idParamDto, 'params'), validate(reviewDto), c.review);
export default router;
