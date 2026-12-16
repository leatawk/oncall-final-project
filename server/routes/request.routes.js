import { Router } from 'express';
import * as c from '../controllers/request.controller.js';
import * as bookings from '../controllers/booking.controller.js';
import { acceptParamsDto } from '../dto/booking.request.dto.js';
import { validate } from '../middleware/validation.middleware.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { createRequestDto } from '../dto/serviceRequest.request.dto.js';
import { idParamDto } from '../dto/location.request.dto.js';

const router = Router();
router.use(requireAuth, requireRole('customer'));
router.post('/', validate(createRequestDto), c.create);
router.get('/', c.listMine);
router.get('/:id', validate(idParamDto, 'params'), c.getOne);
router.post('/:id/quotations/:quotationId/accept', validate(acceptParamsDto, 'params'), bookings.acceptQuotation);
export default router;
