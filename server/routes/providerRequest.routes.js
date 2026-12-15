// Requests sent to the logged-in professional, and their quotations.
import { Router } from 'express';
import * as c from '../controllers/booking.controller.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { idParamValidator } from '../validators/location.validator.js';
import { quotationValidator } from '../validators/booking.validator.js';
import { createChecker } from '../utils/validate.js';

const bucketValidator = (input) => {
  const c = createChecker(input);
  c.oneOf('bucket', ['new', 'quoted', 'booked', 'done', 'closed']);
  return c;
};

const router = Router();
router.use(requireAuth, requireRole('provider'));
router.get('/', validate(bucketValidator, 'query'), c.inbox);
router.get('/:id', validate(idParamValidator, 'params'), c.inboxItem);
router.post('/:id/quotations', validate(idParamValidator, 'params'), validate(quotationValidator), c.sendQuotation);
router.post('/:id/decline', validate(idParamValidator, 'params'), c.decline);
export default router;
