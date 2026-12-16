// Requests sent to the logged-in professional, and their quotations.
import { Router } from 'express';
import * as c from '../controllers/booking.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamDto } from '../dto/location.request.dto.js';
import { quotationDto } from '../dto/booking.request.dto.js';
import { createChecker } from '../utils/validate.js';

const bucketDto = (input) => {
  const c = createChecker(input);
  c.oneOf('bucket', ['new', 'quoted', 'booked', 'done', 'closed']);
  return c;
};

const router = Router();
router.use(requireAuth, requireRole('provider'));
router.get('/', validate(bucketDto, 'query'), c.inbox);
router.get('/:id', validate(idParamDto, 'params'), c.inboxItem);
router.post('/:id/quotations', validate(idParamDto, 'params'), validate(quotationDto), c.sendQuotation);
router.post('/:id/decline', validate(idParamDto, 'params'), c.decline);
export default router;
