// A customer's own review: change or delete it (writing one is POST /api/providers/:id/reviews)
import { Router } from 'express';
import * as c from '../controllers/review.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamDto } from '../dto/location.request.dto.js';
import { reviewBodyDto } from '../dto/review.request.dto.js';

const router = Router();
router.use(requireAuth, requireRole('customer'));
router.put('/:id', validate(idParamDto, 'params'), validate(reviewBodyDto), c.update);
router.delete('/:id', validate(idParamDto, 'params'), c.remove);
export default router;
